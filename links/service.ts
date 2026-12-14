import { parseJson } from "ziran";
import { isObject } from "ziran/json/json";
import type { AccountScope } from "ziran/storage/accounts";
import { linkEndpoints, validLinkName } from "./contracts";
import { createLinkRegistry as registry, linkCapability, linkVersion } from "./providers";
import {
  decodeLinkRead as readLink,
  decodeLinkReceipt as readReceipt,
  encodeLinkEdit as writeEdit,
  encodeLinkOpen as writeOpen
} from "./wire";
import type {
  LinkEdit,
  LinkOpen,
  LinkProvider,
  LinkRead,
  LinkReceipt,
  LinkResult
} from "./contracts";

export type {
  LinkDay,
  LinkEdit,
  LinkOpen,
  LinkProvider,
  LinkRead,
  LinkReceipt,
  LinkResult,
  LinkStore,
  LinkTarget,
  Links,
  LinkView
} from "./contracts";

export { sessionChange, canEditSession } from "./sessions";
export { roundSeconds } from "./rules";

export const installedLinksContract = { name: linkCapability, version: linkVersion };
export const installedLinksEndpoints = linkEndpoints;
export const createLinkRegistry = registry;

export function decodeLinkRead(reply: string | undefined): LinkRead {
  return readLink(reply);
}

export function decodeLinkReceipt(reply: string | undefined): LinkReceipt {
  return readReceipt(reply);
}

export function encodeLinkEdit(edit: LinkEdit): string | undefined {
  return writeEdit(edit);
}

export function encodeLinkOpen(link: LinkOpen): string | undefined {
  return writeOpen(link);
}

export interface LinkServiceSession {
  scope: AccountScope;
  provider: LinkProvider;
}

interface EditReceipt {
  id: string;
  request: string;
  result: LinkReceipt;
}

function receipt(result: LinkResult): string {
  return JSON.stringify({ status: result.status, data: { revision: result.revision } });
}

const pending = '{"status":"pending"}';
const invalid = '{"status":"invalid"}',
  unavailable = '{"status":"unavailable"}';
const receiptLimit = 32;

function settleEdit(edit: EditReceipt): LinkResult | undefined {
  const poll = edit.result.poll;
  if (poll === undefined) {
    return edit.result;
  }
  const result = poll();
  if (result === undefined) {
    return undefined;
  }
  edit.result = { status: result.status, revision: result.revision };
  return result;
}

function editRequest(value: unknown): LinkEdit | undefined {
  if (
    !isObject(value) ||
    typeof value.base !== "string" ||
    !value.base ||
    typeof value.id !== "string" ||
    !validLinkName(value.id) ||
    typeof value.session_id !== "string" ||
    !value.session_id ||
    typeof value.deleted !== "boolean" ||
    !Array.isArray(value.rounds) ||
    value.rounds.length > 256
  ) {
    return undefined;
  }
  const rounds: number[] = [];
  for (let i = 0; i < value.rounds.length; i++) {
    const round = value.rounds[i];
    if (
      typeof round !== "number" ||
      Math.floor(round) !== round ||
      round < 0 ||
      round > 2147483647
    ) {
      return undefined;
    }
    rounds.push(round);
  }
  return {
    base: value.base,
    id: value.id,
    session_id: value.session_id,
    deleted: value.deleted,
    rounds
  };
}

function openRequest(value: unknown, provider: LinkProvider): LinkOpen | undefined {
  if (
    !isObject(value) ||
    value.source !== provider.source ||
    (value.app !== undefined && value.app !== provider.id) ||
    typeof value.id !== "string" ||
    !validLinkName(value.id) ||
    typeof value.local_date !== "number" ||
    Math.floor(value.local_date) !== value.local_date ||
    value.local_date < 10101 ||
    value.local_date > 99991231
  ) {
    return undefined;
  }
  return {
    source: provider.source,
    app: provider.id,
    id: value.id,
    local_date: value.local_date
  };
}

/** Publish the link operations of the provider's currently selected account. */
export function createLinkService(
  id: string,
  current: () => LinkServiceSession | undefined
) {
  const identity = JSON.stringify({ id, api: 1 });
  let owner: LinkProvider | undefined;
  let recent: EditReceipt[] = [];
  let next = 0;
  return (request: string): string => {
    if (request === "api") {
      return identity;
    }
    const parsed = parseJson(request);
    const envelope = parsed.ok ? parsed.value : undefined;
    if (
      !isObject(envelope) ||
      typeof envelope.endpoint !== "string" ||
      typeof envelope.request !== "string"
    ) {
      return invalid;
    }
    const active = current(),
      scope = envelope.scope;
    if (
      active === undefined ||
      !isObject(scope) ||
      !active.scope.owner ||
      !active.scope.node ||
      active.scope.owner !== scope.owner ||
      active.scope.node !== scope.node ||
      active.provider.id !== id
    ) {
      return unavailable;
    }
    const provider = active.provider;
    if (owner !== provider) {
      owner = provider;
      recent = [];
      next = 0;
    }
    if (envelope.endpoint === linkEndpoints.describeLinks) {
      return JSON.stringify({
        source: provider.source,
        read: true,
        edit: provider.edit !== undefined,
        open: provider.open !== undefined
      });
    }
    if (envelope.endpoint === linkEndpoints.links) {
      return JSON.stringify(provider.read());
    }
    const decoded = parseJson(envelope.request);
    if (!decoded.ok) {
      return invalid;
    }
    if (envelope.endpoint === linkEndpoints.editLinkResult) {
      const value = decoded.value;
      if (isObject(value)) {
        for (let i = 0; i < recent.length; i++) {
          if (recent[i].id === value.id) {
            const result = settleEdit(recent[i]);
            return result === undefined ? pending : receipt(result);
          }
        }
      }
      return unavailable;
    }
    if (envelope.endpoint === linkEndpoints.editLink) {
      const edit = provider.edit,
        change = editRequest(decoded.value);
      if (edit === undefined || change === undefined) {
        return edit === undefined ? unavailable : invalid;
      }
      const content = JSON.stringify(change);
      if (content.length > 4096) {
        return invalid;
      }
      for (let i = 0; i < recent.length; i++) {
        const entry = recent[i];
        if (entry.id === change.id) {
          if (entry.request !== content) {
            return invalid;
          }
          const result = settleEdit(entry);
          return result === undefined ? pending : receipt(result);
        }
      }
      const last = recent[(next + receiptLimit - 1) % receiptLimit];
      if (last !== undefined && settleEdit(last) === undefined) {
        return unavailable;
      }
      const result = edit(change);
      if (result.status === "unavailable" && result.poll === undefined) {
        return receipt(result);
      }
      recent[next] = { id: change.id, request: content, result };
      next = (next + 1) % receiptLimit;
      return result.poll === undefined ? receipt(result) : pending;
    }
    if (envelope.endpoint === linkEndpoints.openLink) {
      const open = provider.open,
        link = openRequest(decoded.value, provider);
      if (open === undefined || link === undefined) {
        return open === undefined ? unavailable : invalid;
      }
      const status = open(link);
      return JSON.stringify({ status });
    }
    return invalid;
  };
}
