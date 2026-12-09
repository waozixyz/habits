import { parseJson } from "ziran";
import {
  invokeInstalledContract,
  listInstalledApps
} from "../../../../modules/app/installed";
import type {
  InstalledApi,
  InstalledInvocation
} from "../../../../modules/app/installed";
import { isObject } from "../../../../modules/json/json";
import { reply } from "../../../../modules/rpc/reply";
import type { AccountScope } from "../../../../modules/storage/accounts";
import { endpoints } from "../data/endpoints";
import type { LinkEdit, LinkOpen } from "../data/records";
import type {
  LinkOpenOperation,
  LinkRead,
  LinkReceipt,
  LinkResult,
  LinkStore
} from "./contracts";
import { linkCapability, linkVersion } from "./providers";
import type { LinkProvider } from "./contracts";
import {
  decodeLinkRead,
  decodeLinkReceipt,
  encodeLinkEdit,
  encodeLinkOpen
} from "./wire";

interface RemoteLink {
  app: InstalledApi;
  describe?: InstalledInvocation;
  reading?: InstalledInvocation;
  snapshot: LinkRead;
  edit: boolean;
  open: boolean;
  release?: () => void;
}

function linkSource(id: string): number {
  // Only these owners can claim the numeric sources stored in old habit rows.
  return id === "practice" ? 1 : id === "diary" ? 2 : 0;
}

export interface InstalledLinks {
  store: LinkStore;
  frame: () => boolean;
  refresh: () => boolean;
  release: () => void;
}

/** Installed providers receive only link-contract messages. */
export function installedLinks(
  registry: {
    register: (provider: LinkProvider) => (() => void) | undefined;
    store: LinkStore;
  },
  scope: AccountScope
): InstalledLinks {
  let remote: RemoteLink[] = [];
  function call(
    app: InstalledApi,
    endpoint: string,
    request: string
  ): InstalledInvocation {
    return invokeInstalledContract(
      app,
      linkCapability,
      linkVersion,
      JSON.stringify({ endpoint, request, scope }),
      endpoint === endpoints.openLink
    );
  }
  function edit(item: RemoteLink, change: LinkEdit): LinkReceipt {
    const request = encodeLinkEdit(change);
    if (request === undefined) {
      return { status: "invalid", revision: "" };
    }
    let invocation = call(item.app, endpoints.editLink, request);
    let waiting = false;
    function poll(): LinkResult | undefined {
      const result = invocation.poll();
      if (result.state === "pending") {
        return undefined;
      }
      if (result.reply !== undefined) {
        const parsed = parseJson(result.reply);
        if (parsed.ok && isObject(parsed.value) && parsed.value.status === "pending") {
          waiting = true;
          return undefined;
        }
      }
      return decodeLinkReceipt(result.reply);
    }
    const result = poll();
    return result === undefined
      ? {
          status: "unavailable",
          revision: "",
          poll: () => {
            if (waiting) {
              waiting = false;
              invocation = call(
                item.app,
                endpoints.editLinkResult,
                JSON.stringify({ id: change.id })
              );
            }
            return poll();
          }
        }
      : result;
  }
  function open(item: RemoteLink, value: LinkOpen): LinkOpenOperation {
    const request = encodeLinkOpen(value);
    if (request === undefined) {
      return { poll: () => "invalid" };
    }
    const invocation = call(item.app, endpoints.openLink, request);
    const poll = () => {
      const result = invocation.poll();
      return result.state === "pending" ? undefined : reply(result.reply).status;
    };
    return { poll };
  }
  function unregister(item: RemoteLink) {
    if (item.release !== undefined) {
      item.release();
      item.release = undefined;
    }
    item.snapshot = { status: "unavailable" };
    item.reading = undefined;
  }
  function release() {
    for (let i = 0; i < remote.length; i++) {
      unregister(remote[i]);
    }
    remote = [];
  }
  function refresh(): boolean {
    const found = listInstalledApps(linkCapability, linkVersion);
    if (found === undefined) {
      const changed = remote.length > 0;
      release();
      return changed;
    }
    const next: RemoteLink[] = [];
    const previous: Record<string, RemoteLink | undefined> = {};
    for (let i = 0; i < remote.length; i++) {
      previous["$" + remote[i].app.id] = remote[i];
    }
    for (let i = 0; i < found.length; i++) {
      const app = found[i],
        key = "$" + app.id;
      const saved = previous[key];
      const item =
        saved !== undefined && saved.app.api === app.api
          ? saved
          : ({
              app,
              snapshot: { status: "unavailable" },
              edit: false,
              open: false
            } as RemoteLink);
      if (item === saved) {
        previous[key] = undefined;
      }
      if (item.describe === undefined) {
        item.describe = call(app, endpoints.describeLinks, "{}");
      }
      next.push(item);
    }
    let changed = false;
    for (let i = 0; i < remote.length; i++) {
      const item = remote[i];
      if (previous["$" + item.app.id] !== undefined) {
        unregister(item);
        changed = true;
      }
    }
    remote = next;
    return changed;
  }
  function frame(): boolean {
    let changed = false;
    for (let i = 0; i < remote.length; i++) {
      const item = remote[i];
      const describe = item.describe;
      if (describe !== undefined) {
        const result = describe.poll();
        if (result.state !== "pending") {
          item.describe = undefined;
          const parsed =
            result.reply === undefined ? undefined : parseJson(result.reply);
          const info =
            parsed !== undefined && parsed.ok && isObject(parsed.value)
              ? parsed.value
              : undefined;
          const source = linkSource(item.app.id);
          if (info === undefined || info.read !== true || info.source !== source) {
            changed = item.release !== undefined || changed;
            unregister(item);
          } else {
            const editing = info.edit === true,
              opening = info.open === true;
            if (
              item.release === undefined ||
              item.edit !== editing ||
              item.open !== opening
            ) {
              unregister(item);
              item.edit = editing;
              item.open = opening;
              item.release = registry.register({
                id: item.app.id,
                source,
                read: () => item.snapshot,
                edit: editing ? (change: LinkEdit) => edit(item, change) : undefined,
                openRemote: opening ? (value: LinkOpen) => open(item, value) : undefined
              });
              changed = true;
            }
            if (item.release !== undefined && item.reading === undefined) {
              item.reading = call(item.app, endpoints.links, "{}");
            }
          }
        }
      }
      const reading = item.reading;
      if (reading !== undefined) {
        const result = reading.poll();
        if (result.state !== "pending") {
          item.reading = undefined;
          const before = item.snapshot;
          const after = decodeLinkRead(result.reply);
          item.snapshot = after;
          const beforeRevision = before.data === undefined ? "" : before.data.revision;
          const afterRevision = after.data === undefined ? "" : after.data.revision;
          changed =
            before.status !== after.status ||
            beforeRevision !== afterRevision ||
            changed;
        }
      }
    }
    return changed;
  }
  return { store: registry.store, frame, refresh, release };
}
