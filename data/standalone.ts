import { installedRoutineSteps } from "../host/routine-steps";
import { documents } from "ziran/storage/documents";
import { accountDocuments } from "ziran/storage/accounts";
import { now } from "ziran/time/time";
import { startStandaloneAccounts } from "waozi/entity/profile";
import {
  accountOwner,
  accountSession,
  accountStatus,
  observeAccounts
} from "waozi/entity/profile";
import { profile } from "waozi/entity/profile";
import { createStore } from "./store";
import { documentName } from "./document";
import { createAccountStore } from "./account";
import { accountSync } from "waozi/entity/inbe-sync";
import type { AccountSync } from "waozi/entity/inbe-sync";
import { collectionIndex, collections } from "./sync/collections";
import { prototypeRecords } from "./migrate";
import { abandonAccountMigration, migrateAccount } from "./migrate-account";
import {
  setRecordStore,
  clearRecordStore,
  model,
  recordOwner,
  refreshRecords,
  readStatus,
  writeStatus,
  pendingDayPreview,
  settleWrites,
  commit
} from "./client";
import { restoreView } from "../host/view";
import { syncState, syncStatus } from "../host/client";
import { state } from "../state";
import { refreshProfileLanguage } from "../account-language";
import {
  links,
  linkStatus,
  refreshLinks,
  settleLinks,
  setLinkStore
} from "../links/client";
import { createLinkRegistry } from "../links/providers";
import { installedLinks } from "../links/installed";
import type { InstalledLinks } from "../links/installed";
import { createInstalledRecordService } from "../host/installed-provider";
import type { InstalledRecordOwner } from "../host/installed-provider";
import { createLegacyImporter } from "./legacy-import";
import { localHabitsScope } from "../imports/breeze-contract";

export function startStandalone() {
  const storage = documents("habits"),
    identity = documents("entity");
  let selected = "";
  let writeScope = "";
  let discardWrites: (() => void) | undefined;
  let active: AccountSync | undefined;
  let nextLinkRefresh = 0;
  let current: (() => boolean) | undefined;
  let installed: InstalledLinks | undefined;
  let recordAccess: InstalledRecordOwner | undefined;
  let localAccess: InstalledRecordOwner | undefined;
  const pollAccounts = startStandaloneAccounts(identity, "habits");
  function stopSync() {
    if (active !== undefined) {
      active.stop();
    }
    active = undefined;
    if (installed !== undefined) {
      installed.release();
    }
    current = undefined;
    installed = undefined;
    recordAccess = undefined;
    localAccess = undefined;
    setLinkStore({});
    syncState.value = { pending: false, revision: "" };
    syncStatus.value = "unavailable";
  }
  function closeWriteScope() {
    if (discardWrites !== undefined) {
      discardWrites();
    }
    writeScope = "";
    discardWrites = undefined;
  }
  function select(owner: string, status: string): boolean {
    if (storage.failed()) {
      if (selected === "invalid") {
        return false;
      }
      stopSync();
      closeWriteScope();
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
      closeWriteScope();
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
    // A node change within the same account discards Habits drafts, while
    // the account's Entity profile stays open on the selected node.
    const screen =
      state.screen.value === "profile" && current !== undefined && current()
        ? "profile"
        : "overview";
    stopSync();
    if (writeScope !== scope) {
      closeWriteScope();
      writeScope = scope;
      if (owner === "") {
        discardWrites = () => {
          storage.discard!(documentName);
        };
      } else {
        const account = { owner, node };
        const scoped = accountDocuments(storage, account);
        discardWrites = () => {
          scoped.discard!();
          abandonAccountMigration(account);
        };
      }
    }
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
      const linked = createLinkRegistry(session.current, () => {
        nextLinkRefresh = 0;
      });
      const service = accountSync(
        node,
        saved.keys,
        identity,
        store,
        session.current,
        (failed, refreshed) => {
          syncStatus.value = failed ? "failed" : "ok";
          if (refreshed) {
            refreshRecords();
          }
          syncState.value = { pending: false, revision: "" };
        },
        {
          accepts: (collection) => collectionIndex(collection) >= 0,
          freeNoteCollection: collections[2],
          requirePageEnvelope: false
        }
      );
      active = service;
      syncState.value = { pending: true, revision: "" };
      // Account edits are durable locally before the first download. The
      // exchange fetches the node snapshot before uploading the queued edits.
      const records = { read: store.read, commit: store.commit, accountScoped: true };
      recordAccess = {
        scope,
        routineSteps: installedRoutineSteps,
        publicKey: saved.keys.publicKey,
        account: () => ({ id: owner, node, name: profile.value.name }),
        records,
        commitResult: store.commitResult,
        importLegacy: store.importLegacy,
        committed: (requestSync) => {
          refreshRecords();
          if (requestSync !== false) {
            service.request();
          }
        },
        sync: (operation) => {
          if (operation === 1) {
            service.request();
          }
          const outbox = store.uploads(1);
          return {
            status: outbox.status,
            data:
              outbox.status === "ok"
                ? { pending: outbox.writes.length > 0, revision: model.value.revision }
                : undefined
          };
        }
      };
      setRecordStore(records, service.request);
      const discovered = installedLinks(linked, scope);
      installed = discovered;
      setLinkStore(discovered.store);
      nextLinkRefresh = 0;
      restoreView(screen);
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
        commit(migrated.records, recordOwner.value, () => restoreView());
      } else {
        writeStatus.value = "failed";
      }
    }
    restoreView();
    return true;
  }
  observeAccounts(select);
  const installedRecords = createInstalledRecordService(
    () => {
      pollAccounts();
      select(accountOwner.value, accountStatus.value);
      return current !== undefined && current() ? recordAccess : undefined;
    },
    (user) => {
      pollAccounts();
      select(accountOwner.value, accountStatus.value);
      if (
        selected !== "guest" ||
        accountStatus.value !== "ok" ||
        accountOwner.value !== ""
      ) {
        return undefined;
      }
      if (localAccess === undefined || localAccess.scope.localUser !== user) {
        const identity = localHabitsScope(user);
        const scoped = accountDocuments(storage, identity);
        const store = createStore(scoped);
        localAccess = {
          scope: { owner: "", node: "", localUser: user },
          publicKey: "",
          account: () => ({ id: identity.owner, node: identity.node, name: "" }),
          records: store,
          commitResult: store.commitResult,
          importLegacy: createLegacyImporter(scoped, false),
          committed: () => {},
          sync: () => ({ status: "unavailable" })
        };
      }
      return localAccess;
    }
  );
  function frame() {
    const accountChanged = pollAccounts();
    const selectionChanged = select(accountOwner.value, accountStatus.value);
    const languageChanged = refreshProfileLanguage();
    if (active === undefined) {
      // Guest writes settle on the same frame even without an account sync
      // service: the durable receipt and refreshed snapshot must surface.
      const write = writeStatus.value;
      const preview = pendingDayPreview();
      const settled = settleWrites();
      if (settled && preview !== undefined && preview === model.value &&
          readStatus.value === "ok" && writeStatus.value === "ok" &&
          state.screen.value === "overview" && state.dialog.value === "") {
        return accountChanged || selectionChanged || languageChanged;
      }
      return (
        accountChanged ||
        selectionChanged ||
        languageChanged ||
        write !== writeStatus.value ||
        settled
      );
    }
    const records = model.value;
    const linked = links.value;
    const read = readStatus.value;
    const link = linkStatus.value;
    const sync = syncStatus.value;
    const write = writeStatus.value;
    installedRecords.frame(
      current !== undefined && current() ? recordAccess : undefined
    );
    active.frame();
    const at = now();
    if (installed !== undefined) {
      const scanned = at >= nextLinkRefresh && installed.refresh();
      if (at >= nextLinkRefresh) {
        nextLinkRefresh = at + 5;
      }
      if (installed.frame() || scanned) {
        refreshLinks();
      }
    }
    const settled = settleWrites();
    const linkedSettled = settleLinks();
    return (
      accountChanged ||
      selectionChanged ||
      languageChanged ||
      records !== model.value ||
      linked !== links.value ||
      read !== readStatus.value ||
      link !== linkStatus.value ||
      sync !== syncStatus.value ||
      write !== writeStatus.value ||
      settled ||
      linkedSettled
    );
  }
  return { frame, handle: installedRecords.handle };
}
