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
import { links, linkStatus, setLinkStore } from "../links/client";
import { acceptsPractice, practiceAccount } from "../links/practice-account";
import { acceptsDiary, diaryAccount } from "../links/diary-account";
import { activeLinks } from "../links/standalone";
import { closeDiaryDay } from "../../diary/view";

export function startStandalone() {
  const storage = documents("habits"),
    identity = documents("entity"),
    practiceStorage = documents("practice"),
    diaryStorage = documents("diary");
  let selected = "";
  let active: AccountSync | undefined;
  let releaseDiary: (() => void) | undefined;
  let current: (() => boolean) | undefined;
  startStandaloneAccounts();
  function stopSync() {
    if (active !== undefined) {
      active.stop();
    }
    active = undefined;
    closeDiaryDay();
    if (releaseDiary !== undefined) {
      releaseDiary();
      releaseDiary = undefined;
    }
    current = undefined;
    setLinkStore({});
    syncStatus.value = "unavailable";
  }
  function select(owner: string, status: string): boolean {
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
        saved.keys.accountId !== owner ||
        !migrateAccount(storage, scope)
      ) {
        clearRecordStore("failed");
        restoreView();
        return true;
      }
      const store = createAccountStore(storage, scope);
      const practice = practiceAccount(practiceStorage, scope);
      const journal = diaryAccount(diaryStorage, scope, saved.keys.privateKey);
      releaseDiary = journal.release;
      current = session.current;
      let requestSync = () => {};
      const linked = activeLinks(
        practice,
        journal,
        session.current,
        () => requestSync(),
        () => (active === undefined ? undefined : active.session())
      );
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
          change: linked.practiceChanged
        },
        {
          store: journal.store,
          accepts: acceptsDiary,
          open: journal.openRecord,
          change: linked.diaryChanged
        }
      );
      active = service;
      requestSync = service.request;
      setRecordStore({ read: store.syncedRead, commit: store.commit }, service.request);
      setLinkStore(linked.store);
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
        commit(migrated.records);
      } else {
        writeStatus.value = "failed";
      }
    }
    restoreView();
    return true;
  }
  observeAccounts(select);
  return () => {
    const selectionChanged = select(accountOwner.value, accountStatus.value);
    if (active === undefined) {
      return selectionChanged;
    }
    const records = model.value;
    const linked = links.value;
    const read = readStatus.value;
    const link = linkStatus.value;
    const sync = syncStatus.value;
    active.frame();
    return (
      selectionChanged ||
      records !== model.value ||
      linked !== links.value ||
      read !== readStatus.value ||
      link !== linkStatus.value ||
      sync !== syncStatus.value
    );
  };
}
