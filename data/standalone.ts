import { documents } from "../../../../modules/storage/documents";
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
import type { AccountSync } from "./sync/network";
import { prototypeRecords } from "./migrate";
import { migrateAccount } from "./migrate-account";
import {
  setRecordStore,
  clearRecordStore,
  model,
  refreshRecords,
  readStatus,
  writeStatus,
  commit
} from "./client";
import { restoreView } from "../host/view";
import { syncStatus } from "../host/client";
import { restorePreferences } from "../state";
import { refreshLinks, setLinkStore } from "../links/client";
import { acceptsPractice, practiceAccount } from "../links/practice-account";

export function startStandalone() {
  const storage = documents("habits"),
    identity = documents("entity"),
    practiceStorage = documents("practice");
  let selected = "";
  let active: AccountSync | undefined;
  let current: (() => boolean) | undefined;
  startStandaloneAccounts();
  function stopSync() {
    if (active !== undefined) {
      active.stop();
    }
    active = undefined;
    current = undefined;
    setLinkStore({});
    syncStatus.value = "unavailable";
  }
  function select(owner: string, status: string) {
    if (status !== "ok") {
      if (selected === "invalid") {
        return;
      }
      stopSync();
      selected = "invalid";
      clearRecordStore("failed");
      restoreView();
      return;
    }
    const node = profile.value.nodes[profile.value.preferred],
      scope = owner === "" ? "guest" : owner + "\n" + node;
    if (scope === selected && (current === undefined || current())) {
      return;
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
        saved.keys.accountId !== owner ||
        !migrateAccount(storage, scope)
      ) {
        clearRecordStore("failed");
        restoreView();
        return;
      }
      const store = createAccountStore(storage, scope);
      const practice = practiceAccount(practiceStorage, scope);
      let practiceFailed = false;
      current = session.current;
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
        {
          store: practice.store,
          accepts: acceptsPractice,
          change: (failed, refreshed) => {
            practiceFailed = failed;
            if (failed || refreshed) {
              refreshLinks();
            }
          }
        }
      );
      active = service;
      setRecordStore({ read: store.syncedRead, commit: store.commit }, service.request);
      setLinkStore({
        read: () => {
          const result = practice.read();
          return practiceFailed && result.status === "unavailable"
            ? { status: "failed" }
            : result;
        },
        edit: (change) => {
          const result = practice.edit(change);
          if (result.status === "ok") {
            service.request();
          }
          return result;
        }
      });
      restoreView();
      return;
    }
    setRecordStore(createStore(storage));
    if (
      owner === "" &&
      readStatus.value === "ok" &&
      model.value.revision === "local-0"
    ) {
      const migrated = prototypeRecords();
      if (migrated.ok) {
        commit(migrated.records);
      } else {
        writeStatus.value = "failed";
      }
    }
    restoreView();
  }
  observeAccounts(select);
  return () => {
    select(accountOwner.value, accountStatus.value);
    if (active !== undefined) {
      active.frame();
    }
  };
}
