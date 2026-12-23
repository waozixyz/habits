import { randomId } from "ziran";
import { copyObject } from "ziran/json/json";
import type { DocumentStorage, DocumentWrite } from "ziran/storage/documents";
import { now } from "ziran/time/time";
import { mergeHabitsBackup } from "./backup";
import type { HabitsMerge, HabitsPlan } from "./backup";
import { documentName, load } from "./document";
import type { Document, Snapshot } from "./document";
import { orderRecords } from "./order";
import { queueChanges } from "./queue";
import type { Records } from "./records";
import { copyKey } from "./sync/collections";
import { copies, outbox, validAccountDocument } from "./sync/state";
import { encodeUpload } from "./sync/uploads";

export interface HabitsBackupWrite {
  /** What came in, once step() says "done". */
  added: HabitsPlan;
  /** Call it once per frame until it says something else than "working". */
  step: () => "working" | "done" | "failed";
  /** Gives up, unless it is being saved already. */
  stop: () => void;
}

export interface HabitsBackupStore {
  read: () => Records | undefined;
  /** What adding BACKUP would do. */
  plan: (backup: Records, restore: boolean) => HabitsPlan | undefined;
  /** All or nothing, in one write. */
  add: (backup: Records, restore: boolean) => HabitsBackupWrite;
}

// So many records are checked for their upload in one step.
const checkedAtOnce = 500;

/** The records of one person as a backup needs them. UPLOAD queues what comes in. */
export function createBackupStore(
  storage: DocumentStorage,
  account: boolean,
  upload: boolean
): HabitsBackupStore {
  const valid = account ? validAccountDocument : undefined;
  function read(): Records | undefined {
    const before = load(storage, valid);
    return before.status === "ok" ? before.records : undefined;
  }

  function add(backup: Records, restore: boolean): HabitsBackupWrite {
    const added: HabitsPlan = { habits: 0, days: 0, deleted: 0 };
    let state: "working" | "done" | "failed" = "working",
      before: Snapshot | undefined,
      merge: HabitsMerge | undefined,
      next: Document | undefined,
      checked = 0,
      write: DocumentWrite | undefined;

    function again() {
      merge = next = write = undefined;
    }
    function fail(): "failed" {
      state = "failed";
      return state;
    }
    function finish(): "done" {
      if (merge !== undefined) {
        added.habits = merge.habits;
        added.days = merge.days;
        added.deleted = restore ? merge.deleted : 0;
      }
      state = "done";
      return state;
    }
    function prepare(): "working" | "done" | "failed" {
      before = load(storage, valid);
      if (before.status !== "ok") {
        return before.status === "unavailable" ? "working" : fail();
      }
      merge = mergeHabitsBackup(before.records, backup, restore, account, now());
      if (merge === undefined) {
        return fail();
      }
      if (!merge.changed.initialized) {
        return finish();
      }
      next = copyObject(before.document) as Document;
      merge.records = orderRecords(merge.records);
      checked = 0;
      if (account && upload) {
        const pending = outbox(before.document),
          // Records without a time go up with the first valid second, so that they
          // can't outrank anything.
          queued = queueChanges(pending, merge.records, merge.changed, 1);
        if (queued === undefined) {
          return fail();
        }
        checked = queued.writes.findIndex((item) => item.sequence >= pending.next);
        if (checked < 0) {
          checked = queued.writes.length;
        }
        next.outbox = queued;
      }
      return "working";
    }
    /** True once every new upload is one that the account takes. */
    function check(document: Document): boolean | undefined {
      if (!account || !upload) {
        return true;
      }
      const writes = outbox(document).writes,
        peers = copies(document);
      for (let i = 0; i < checkedAtOnce && checked < writes.length; i++, checked++) {
        const item = writes[checked],
          copy = peers[copyKey(item.collection, item.id)] ?? "";
        if (encodeUpload(item, copy) === undefined) {
          return undefined;
        }
      }
      return checked >= writes.length;
    }
    function step(): "working" | "done" | "failed" {
      if (state !== "working") {
        return state;
      }
      if (merge === undefined || next === undefined) {
        return prepare();
      }
      if (write === undefined) {
        const ready = check(next);
        if (ready !== true) {
          return ready === undefined ? fail() : "working";
        }
        if (before?.expected === undefined) {
          return fail();
        }
        next.records = JSON.stringify({
          ...merge.records,
          revision: "backup-" + randomId()
        });
        write = storage.writeIf(documentName, JSON.stringify(next), before.expected);
      }
      if (write === undefined || write.failed()) {
        return fail();
      }
      if (write.conflict()) {
        // Something else was saved in between: look again and merge anew.
        again();
        return "working";
      }
      return write.done() ? finish() : "working";
    }
    return {
      added,
      step,
      stop: () => {
        if (state === "working" && write === undefined) {
          fail();
        }
      }
    };
  }

  return {
    read,
    plan: (backup, restore) => {
      const here = read();
      return here === undefined
        ? undefined
        : mergeHabitsBackup(here, backup, restore, account, now());
    },
    add
  };
}
