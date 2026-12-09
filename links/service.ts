import { parseJson } from "ziran";
import { isObject } from "../../../../modules/json/json";
import type { AccountScope } from "../../../../modules/storage/accounts";
import { endpoints } from "../data/endpoints";
import type { LinkEdit, LinkOpen } from "../data/records";
import type { LinkProvider } from "./providers";
import { validLinkName } from "./targets";

export interface LinkServiceSession {
  scope: AccountScope;
  provider: LinkProvider;
}

const invalid = '{"status":"invalid"}',
  unavailable = '{"status":"unavailable"}';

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
    !Array.isArray(value.rounds)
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
    if (envelope.endpoint === endpoints.describeLinks) {
      return JSON.stringify({
        read: true,
        edit: provider.edit !== undefined,
        open: provider.open !== undefined
      });
    }
    if (envelope.endpoint === endpoints.links) {
      return JSON.stringify(provider.read());
    }
    const decoded = parseJson(envelope.request);
    if (!decoded.ok) {
      return invalid;
    }
    if (envelope.endpoint === endpoints.editLink) {
      const edit = provider.edit,
        change = editRequest(decoded.value);
      if (edit === undefined || change === undefined) {
        return edit === undefined ? unavailable : invalid;
      }
      const result = edit(change);
      return JSON.stringify({
        status: result.status,
        data: { revision: result.revision }
      });
    }
    if (envelope.endpoint === endpoints.openLink) {
      const open = provider.open,
        link = openRequest(decoded.value, provider);
      if (open === undefined || link === undefined) {
        return open === undefined ? unavailable : invalid;
      }
      return JSON.stringify({ status: open(link) });
    }
    return invalid;
  };
}
