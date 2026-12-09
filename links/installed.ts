import { parseJson } from "ziran";
import {
  listInstalledApps,
  requestInstalledContract
} from "../../../../modules/app/installed";
import type { InstalledApi } from "../../../../modules/app/installed";
import { isObject } from "../../../../modules/json/json";
import type { AccountScope } from "../../../../modules/storage/accounts";
import { endpoints } from "../data/endpoints";
import type { LinkEdit, LinkOpen } from "../data/records";
import type { LinkStore } from "./contracts";
import { linkCapability, linkVersion } from "./providers";
import type { LinkProvider } from "./providers";
import { linkStore } from "./transport";

interface RemoteLink {
  app: InstalledApi;
  release: () => void;
}

function provider(app: InstalledApi, scope: AccountScope): LinkProvider | undefined {
  function call(endpoint: string, request: string): string | undefined {
    return requestInstalledContract(
      app,
      linkCapability,
      linkVersion,
      JSON.stringify({ endpoint, request, scope }),
      endpoint === endpoints.openLink
    );
  }
  const reply = call(endpoints.describeLinks, "{}");
  if (reply === undefined) {
    return undefined;
  }
  const described = parseJson(reply);
  if (!described.ok || !isObject(described.value)) {
    return undefined;
  }
  const info = described.value;
  const store = linkStore(call);
  const read = store.read;
  if (read === undefined || info.read !== true) {
    return undefined;
  }
  return {
    id: app.id,
    // These two IDs own the released numeric sources used by old habit rows.
    // Other providers always use qualified references and source zero.
    source: app.id === "practice" ? 1 : app.id === "diary" ? 2 : 0,
    read,
    edit: info.edit === true ? store.edit : undefined,
    open: info.open === true ? store.open : undefined
  };
}

/** Installed providers receive only link-contract messages. */
export function installedLinks(
  registry: {
    register: (provider: LinkProvider) => (() => void) | undefined;
    store: LinkStore;
  },
  scope: AccountScope
) {
  let remote: RemoteLink[] = [];
  function release() {
    for (let i = 0; i < remote.length; i++) {
      remote[i].release();
    }
    remote = [];
  }
  function refresh() {
    const found = listInstalledApps(linkCapability, linkVersion);
    if (found === undefined) {
      release();
      return;
    }
    const next: RemoteLink[] = [];
    const available: Record<string, number> = {};
    const retained: Record<string, boolean> = {};
    for (let i = 0; i < found.length; i++) {
      available["$" + found[i].id] = found[i].api;
    }
    for (let i = 0; i < remote.length; i++) {
      const item = remote[i];
      const name = "$" + item.app.id;
      if (available[name] === item.app.api) {
        next.push(item);
        retained[name] = true;
      } else {
        item.release();
      }
    }
    for (let i = 0; i < found.length; i++) {
      const app = found[i];
      if (retained["$" + app.id]) {
        continue;
      }
      const extension = provider(app, scope);
      if (extension !== undefined) {
        const unregister = registry.register(extension);
        if (unregister !== undefined) {
          next.push({ app, release: unregister });
        }
      }
    }
    remote = next;
  }
  const read = registry.store.read;
  const edit = registry.store.edit;
  const open = registry.store.open;
  const store: LinkStore = {
    read: () => {
      refresh();
      return read === undefined ? { status: "unavailable" } : read();
    },
    edit: (change: LinkEdit) => {
      refresh();
      return edit === undefined
        ? { status: "unavailable", revision: "" }
        : edit(change);
    },
    open: (link: LinkOpen) => {
      refresh();
      return open === undefined ? "unavailable" : open(link);
    }
  };
  return { store, release };
}
