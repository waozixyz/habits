import { accountDocuments } from "ziran/storage/accounts";
import { documents } from "ziran/storage/documents";
import type { DocumentStorage } from "ziran/storage/documents";
import { accountSync } from "waozi/entity/inbe-sync";
import type { AccountSync } from "waozi/entity/inbe-sync";
import type { AccountKeys } from "ziran/mesh/keys";
import { createAccountStore } from "../data/account";
import { createBackupStore } from "../data/backup-store";
import type { HabitsBackupStore } from "../data/backup-store";
import type { RecordStore } from "../data/contracts";
import type { Status } from "../data/endpoints";
import { createLegacyImporter } from "../data/legacy-import";
import type { LegacyImportResult } from "../data/legacy-import";
import { createStore } from "../data/store";
import { collectionIndex, collections } from "../data/sync/collections";
import { emptyRecords } from "../data/wire";
import {
  localHabitsScope,
  validLegacyBatch,
  validLegacyUser
} from "../imports/breeze-contract";
import type { LegacyHabitsBatch, LegacyHabitsScope } from "../imports/breeze-contract";
import type { LinkStore } from "../links/contracts";
import type { HabitsHost, ProfileHost, SyncRead } from "./contracts";

export interface HabitsModuleScope extends LegacyHabitsScope {
  current: () => boolean;
  syncEnabled: boolean;
  /** Keep the signed-in outbox while the host pauses network transfers. */
  syncPaused?: boolean;
  keys?: AccountKeys;
  name?: string;
}

export interface HabitsModuleOptions {
  profile?: ProfileHost;
  links?: LinkStore;
  storage?: DocumentStorage;
  identity?: DocumentStorage;
}

/** The records on screen for a backup, until the profile changes. */
export interface HabitsBackupSource extends HabitsBackupStore {
  current: () => boolean;
}

export interface HabitsImportReceipt {
  status: Status | "pending";
  revision?: string;
}

interface ActiveScope {
  selection: HabitsModuleScope;
  records: RecordStore;
  importLegacy: (batch: LegacyHabitsBatch) => LegacyImportResult;
  backup: HabitsBackupStore;
  service?: AccountSync;
  sync?: (operation: number) => SyncRead;
}

function sameScope(left: LegacyHabitsScope, right: LegacyHabitsScope): boolean {
  return (
    left.owner === right.owner &&
    left.node === right.node &&
    left.localUser === right.localUser
  );
}

function validScope(scope: HabitsModuleScope): boolean {
  if (scope.owner === "") {
    return (
      scope.node === "" &&
      !scope.syncEnabled &&
      (scope.localUser === undefined || validLegacyUser(scope.localUser))
    );
  }
  return (
    scope.node !== "" &&
    scope.localUser === undefined &&
    (!scope.syncEnabled ||
      (scope.keys !== undefined && scope.keys.accountId === scope.owner))
  );
}

function sameSelection(left: HabitsModuleScope, right: HabitsModuleScope): boolean {
  return (
    sameScope(left, right) &&
    left.syncEnabled === right.syncEnabled &&
    left.syncPaused === right.syncPaused &&
    (!left.syncEnabled || left.keys?.publicKey === right.keys?.publicKey)
  );
}

/** Open the ordinary Habits stores in the embedding application's sandbox. */
export function createModuleProvider(
  selected: () => HabitsModuleScope | undefined,
  options: HabitsModuleOptions
) {
  const storage: DocumentStorage = options.storage ?? documents("habits");
  let active: ActiveScope | undefined;
  let presented: ActiveScope | undefined;
  let changed = false;
  let previousStatus: Status = "unavailable";

  function available(): ActiveScope | undefined {
    const held = active,
      next = selected();
    return held !== undefined &&
      next !== undefined &&
      sameSelection(held.selection, next) &&
      held.selection.current() &&
      next.current()
      ? held
      : undefined;
  }

  function visible(): ActiveScope | undefined {
    const held = available();
    return held === presented ? held : undefined;
  }

  function open(selection: HabitsModuleScope): ActiveScope {
    const localUser = selection.localUser;
    if (selection.owner === "") {
      const scoped =
        localUser === undefined
          ? storage
          : accountDocuments(storage, localHabitsScope(localUser));
      return {
        selection,
        records: createStore(scoped),
        importLegacy: createLegacyImporter(scoped, false),
        backup: createBackupStore(scoped, false, false)
      };
    }
    const store = createAccountStore(storage, selection, selection.syncEnabled);
    const state: ActiveScope = {
      selection,
      records: store,
      importLegacy: store.importLegacy,
      backup: createBackupStore(
        accountDocuments(storage, selection),
        true,
        selection.syncEnabled
      )
    };
    const keys = selection.keys;
    if (selection.syncEnabled && !selection.syncPaused && keys !== undefined) {
      let failed = false;
      let pending = true;
      let progress: number | undefined;
      const service = accountSync(
        selection.node,
        keys,
        options.identity ?? documents("entity"),
        store,
        () => available() === state,
        (syncFailed) => {
          failed = syncFailed;
          pending = false;
          progress = undefined;
          changed = true;
        },
        {
          progress: (percent) => {
            if (progress !== percent) {
              progress = percent;
              pending = true;
              failed = false;
              changed = true;
            }
          },
          accepts: (collection) => collectionIndex(collection) >= 0,
          freeNoteCollection: collections[2],
          requirePageEnvelope: false
        }
      );
      state.service = service;
      state.sync = (operation) => {
        if (operation === 1) {
          failed = false;
          pending = true;
          service.request();
        }
        if (failed) {
          return { status: "failed" };
        }
        const outbox = store.uploads(1);
        return {
          status: outbox.status,
          data:
            outbox.status === "ok"
              ? {
                  progress,
                  pending: pending || outbox.writes.length > 0,
                  revision: store.read().records.revision
                }
              : undefined
        };
      };
    }
    return state;
  }

  function reconcile(): Status {
    const selection = selected();
    const status: Status =
      selection === undefined || !selection.current()
        ? "unavailable"
        : !validScope(selection)
          ? "invalid"
          : storage.failed()
            ? "failed"
            : storage.ready()
              ? "ok"
              : "unavailable";
    if (status !== previousStatus) {
      previousStatus = status;
      changed = true;
    }
    if (active !== undefined && (status !== "ok" || available() === undefined)) {
      const service = active.service;
      active = undefined;
      if (service !== undefined) {
        service.stop();
      }
      changed = true;
    }
    if (status === "ok" && selection !== undefined) {
      if (active === undefined) {
        active = open({ ...selection });
        changed = true;
      } else if (active.selection.name !== selection.name) {
        active.selection.name = selection.name;
        changed = true;
      }
    }
    return status;
  }

  const links = options.links;
  const linkStore: LinkStore = {};
  if (links !== undefined) {
    const read = links.read,
      edit = links.edit,
      open = links.open;
    if (read !== undefined) {
      linkStore.read = () =>
        visible() === undefined ? { status: "unavailable" } : read();
    }
    if (edit !== undefined) {
      linkStore.edit = (change) =>
        visible() === undefined
          ? { status: "unavailable", revision: "" }
          : edit(change);
    }
    if (open !== undefined) {
      linkStore.open = (link) => (visible() === undefined ? "unavailable" : open(link));
    }
  }
  const host: HabitsHost = {
    profile: options.profile,
    links: linkStore,
    account: () => {
      const held = visible();
      if (held === undefined) {
        return { status: previousStatus === "ok" ? "unavailable" : previousStatus };
      }
      const selection = held.selection,
        localUser = selection.localUser;
      if (selection.owner === "" && localUser === undefined) {
        return { status: "missing" };
      }
      const scope = localUser === undefined ? selection : localHabitsScope(localUser);
      return {
        status: "ok",
        account: { id: scope.owner, node: scope.node, name: selection.name ?? "" }
      };
    },
    records: {
      read: () => {
        const held = visible();
        return held === undefined
          ? { status: "unavailable", records: emptyRecords("") }
          : held.records.read();
      },
      commit: (commit, previewDay) => {
        const held = visible();
        return held === undefined
          ? { status: "unavailable", revision: "" }
          : held.records.commit(commit, previewDay);
      }
    },
    sync: (operation) => {
      const held = visible();
      const sync = held === undefined ? undefined : held.sync;
      return sync === undefined ? { status: "unavailable" } : sync(operation);
    }
  };

  function importBatch(
    scope: LegacyHabitsScope,
    batch: LegacyHabitsBatch
  ): HabitsImportReceipt {
    const status = reconcile();
    if (status !== "ok") {
      return { status } as HabitsImportReceipt;
    }
    const held = available();
    if (held === undefined || !sameScope(held.selection, scope)) {
      return { status: "unavailable" };
    }
    if (
      (scope.owner === "" &&
        (scope.localUser === undefined || scope.localUser !== batch.sourceUser)) ||
      !validLegacyBatch(batch, JSON.stringify(batch))
    ) {
      return { status: "invalid" };
    }
    const upload = held.selection.syncEnabled && batch.syncEnabled !== false;
    const imported = held.importLegacy(
      upload ? batch : { ...batch, syncEnabled: false }
    );
    if (imported.changed) {
      changed = true;
      if (upload && held.service !== undefined) {
        held.service.request();
      }
    }
    return imported.status === "ok"
      ? { status: "ok", revision: batch.id }
      : ({ status: imported.status } as HabitsImportReceipt);
  }

  function backup(): HabitsBackupSource | undefined {
    const held = reconcile() === "ok" ? available() : undefined;
    if (held === undefined) {
      return undefined;
    }
    const store = held.backup;
    return {
      current: () => available() === held,
      read: store.read,
      plan: store.plan,
      planJob: store.planJob,
      add: (records, restore) => {
        const write = store.add(records, restore);
        return {
          added: write.added,
          progress: write.progress,
          stop: write.stop,
          step: () => {
            const state = write.step();
            if (state === "done") {
              changed = true;
              held.service?.request();
            }
            return state;
          }
        };
      }
    };
  }

  return {
    host,
    backup,
    scope: () => {
      const held = visible();
      return held === undefined ? undefined : held.selection;
    },
    importBatch,
    linksChanged: () => {
      changed = true;
    },
    frame: (_time: number) => {
      reconcile();
      presented = active;
      const service = active?.service;
      if (service !== undefined) {
        service.frame();
      }
      const refresh = changed;
      changed = false;
      return refresh;
    }
  };
}
