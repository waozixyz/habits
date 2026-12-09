import { documents } from "../../../../modules/storage/documents";
import { now } from "../../../../modules/time/time";
import { startStandaloneAccounts } from "../../entity/account/standalone";
import {
  accountOwner,
  accountSession,
  accountStatus,
  observeAccounts
} from "../../entity/account/state";
import { profile } from "../../entity/profile/state";
import { createStore } from "./store";
import { createAccountStore } from "./account";
import { accountSync } from "./sync/network";
import type { AccountSync, SyncSource } from "./sync/network";
import { prototypeRecords } from "./migrate";
import { migrateAccount } from "./migrate-account";
import {
  setRecordStore,
  clearRecordStore,
  model,
  recordOwner,
  refreshRecords,
  readStatus,
  writeStatus,
  settleWrites,
  commit
} from "./client";
import { restoreView } from "../host/view";
import { syncStatus } from "../host/client";
import { restorePreferences } from "../state";
import { links, linkStatus, refreshLinks, setLinkStore } from "../links/client";
import { createLinkRegistry } from "../links/providers";
import { installedLinks } from "../links/installed";
import type { LinkContext, LinkExtension } from "../links/extension";

export function startStandalone(extensions: LinkExtension[] = []) {
  const storage = documents("habits"),
    identity = documents("entity");
  let selected = "";
  let active: AccountSync | undefined;
  let nextLinkRefresh = 0;
  let releaseLinks: (() => void)[] = [];
  let current: (() => boolean) | undefined;
  const pollAccounts = startStandaloneAccounts();
  function stopSync() {
    if (active !== undefined) {
      active.stop();
    }
    active = undefined;
    for (let i = 0; i < releaseLinks.length; i++) {
      releaseLinks[i]();
    }
    releaseLinks = [];
    current = undefined;
    setLinkStore({});
    syncStatus.value = "unavailable";
  }
  function select(owner: string, status: string): boolean {
    if (storage.failed()) {
      if (selected === "invalid") {
        return false;
      }
      stopSync();
      selected = "invalid";
      clearRecordStore("failed");
      restoreView();
      return true;
    }
    if (!storage.ready() || status === "pending") {
      // The store is still opening; retry on the next frame without
      // surfacing a half-open account state.
      return false;
    }
    if (status !== "ok") {
      if (selected === "invalid") {
        return false;
      }
      stopSync();
      selected = "invalid";
      clearRecordStore("failed");
      restoreView();
      return true;
    }
    const node = profile.value.nodes[profile.value.preferred],
      scope = owner === "" ? "guest" : owner + "\n" + node;
    if (scope === selected && (current === undefined || current())) {
      return false;
    }
    stopSync();
    selected = scope;
    if (owner !== "") {
      const scope = { owner, node };
      const session = accountSession();
      const saved = session === undefined ? undefined : session.store.read();
      if (
        session === undefined ||
        saved === undefined ||
        !saved.ok ||
        saved.keys === undefined ||
        saved.keys.accountId !== owner
      ) {
        clearRecordStore("failed");
        restoreView();
        return true;
      }
      const migrated = migrateAccount(storage, scope);
      if (migrated === "pending") {
        // The snapshot conversion is still becoming durable; leave the
        // selection open so the next frame retries the same scope.
        selected = "";
        clearRecordStore("unavailable");
        return true;
      }
      if (migrated === "failed") {
        clearRecordStore("failed");
        restoreView();
        return true;
      }
      const store = createAccountStore(storage, scope);
      current = session.current;
      let requestSync = () => {};
      const context: LinkContext = {
        scope,
        current: session.current,
        refresh: refreshLinks,
        request: () => requestSync(),
        session: () => (active === undefined ? undefined : active.session())
      };
      const linked = createLinkRegistry(context.current, context.request);
      const sources: SyncSource[] = [];
      for (let i = 0; i < extensions.length; i++) {
        const extension = extensions[i](context);
        if (extension === undefined) {
          continue;
        }
        const unregister = linked.register(extension.provider);
        const release = extension.close;
        if (unregister === undefined) {
          if (release !== undefined) {
            release();
          }
          continue;
        }
        releaseLinks.push(unregister);
        if (release !== undefined) {
          releaseLinks.push(release);
        }
        if (extension.sync !== undefined) {
          sources.push(extension.sync);
        }
      }
      const service = accountSync(
        node,
        saved.keys,
        identity,
        store,
        session.current,
        (failed, refreshed) => {
          syncStatus.value = failed ? "failed" : "ok";
          const before = model.value.revision;
          if (
            refreshed &&
            refreshRecords() === "ok" &&
            model.value.revision !== before
          ) {
            restorePreferences();
          }
        },
        sources
      );
      active = service;
      requestSync = service.request;
      setRecordStore({ read: store.syncedRead, commit: store.commit }, service.request);
      const discovered = installedLinks(linked, scope);
      releaseLinks.push(discovered.release);
      setLinkStore(discovered.store);
      nextLinkRefresh = now() + 5;
      restoreView();
      return true;
    }
    setRecordStore(createStore(storage));
    if (
      owner === "" &&
      readStatus.value === "ok" &&
      model.value.revision === "local-0"
    ) {
      const migrated = prototypeRecords();
      if (migrated.ok) {
        commit(migrated.records, recordOwner.value, restoreView);
      } else {
        writeStatus.value = "failed";
      }
    }
    restoreView();
    return true;
  }
  observeAccounts(select);
  return () => {
    const accountChanged = pollAccounts();
    const selectionChanged = select(accountOwner.value, accountStatus.value);
    if (active === undefined) {
      // Guest writes settle on the same frame even without an account sync
      // service: the durable receipt and refreshed snapshot must surface.
      const write = writeStatus.value;
      const settled = settleWrites();
      return (
        accountChanged || selectionChanged || write !== writeStatus.value || settled
      );
    }
    const records = model.value;
    const linked = links.value;
    const read = readStatus.value;
    const link = linkStatus.value;
    const sync = syncStatus.value;
    const write = writeStatus.value;
    active.frame();
    const at = now();
    if (at >= nextLinkRefresh) {
      nextLinkRefresh = at + 5;
      refreshLinks();
    }
    const settled = settleWrites();
    return (
      accountChanged ||
      selectionChanged ||
      records !== model.value ||
      linked !== links.value ||
      read !== readStatus.value ||
      link !== linkStatus.value ||
      sync !== syncStatus.value ||
      write !== writeStatus.value ||
      settled
    );
  };
}
