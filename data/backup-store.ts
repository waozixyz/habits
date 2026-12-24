import { retireAfter } from "./history";
import { randomId } from "ziran";
import { copyObject } from "ziran/json/json";
import type { DocumentStorage, DocumentWrite } from "ziran/storage/documents";
import { now } from "ziran/time/time";
import { backupBatch, startBackupMerge } from "./backup";
import type { HabitsMerge, HabitsPlan } from "./backup";
import { documentName, keep, load } from "./document";
import type { Document, Snapshot } from "./document";
import { startOrdering } from "./order";
import { backupQueue } from "./backup-queue";
import { backupEncoder } from "./backup-encode";
import type { Records } from "./records";
import { copies, outbox, validAccountDocument } from "./sync/state";

export interface HabitsBackupWrite {
  /** Fraction of the current attempt. Only a durable write reaches one. */
  progress: () => number;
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
  planJob: (backup: Records, restore: boolean) => HabitsBackupWrite;
  /** All or nothing, in one write. */
  add: (backup: Records, restore: boolean) => HabitsBackupWrite;
}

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

  function add(backup: Records, restore: boolean, preview = false): HabitsBackupWrite {
    const added: HabitsPlan = { habits: 0, days: 0, deleted: 0 };
    let state: "working" | "done" | "failed" = "working",
      before: Snapshot | undefined,
      joining: ReturnType<typeof startBackupMerge> | undefined,
      ordering: ReturnType<typeof startOrdering> | undefined,
      queue: ReturnType<typeof backupQueue> | undefined,
      encode: ReturnType<typeof backupEncoder> | undefined,
      encoded: string | undefined,
      merge: HabitsMerge | undefined,
      next: Document | undefined,
      write: DocumentWrite | undefined,
      stopped = false,
      serialized = 0;

    function clearAttempt() {
      before = joining = merge = next = write = encoded = undefined;
      ordering = queue = encode = undefined;
      serialized = 0;
    }
    function fail(): "failed" {
      clearAttempt();
      state = "failed";
      return state;
    }
    function finish(): "done" {
      if (merge !== undefined) {
        added.habits = merge.habits;
        added.days = merge.days;
        added.deleted = preview || restore ? merge.deleted : 0;
      }
      clearAttempt();
      state = "done";
      return state;
    }
    function prepare(): "working" | "done" | "failed" {
      if (joining === undefined) {
        before = load(storage, valid);
        if (before.status !== "ok") {
          return !preview && before.status === "unavailable" ? "working" : fail();
        }
        joining = startBackupMerge(before.records, backup, restore, account, now());
        return "working";
      }
      const status = joining.step();
      if (status !== "done") return status === "failed" ? fail() : "working";
      merge = joining.result;
      joining = undefined;
      if (preview || !merge.changed.initialized) return finish();
      return "working";
    }
    function step(): "working" | "done" | "failed" {
      if (state !== "working") {
        return state;
      }
      if (merge === undefined) return prepare();
      if (before?.expected === undefined) return fail();
      if (next === undefined) {
        ordering ??= startOrdering(merge.records);
        if (!ordering.step(backupBatch)) return "working";
        merge.records = ordering.records;
        ordering = undefined;
        next = copyObject(before.document) as Document;
        return "working";
      }
      if (encode === undefined) {
        if (account && upload) {
          queue ??= backupQueue(
            outbox(before.document),
            merge.changed,
            copies(before.document)
          );
          const status = queue.step();
          if (status !== "done") return status === "failed" ? fail() : "working";
          next.outbox = queue.result;
          queue = undefined;
        }
        merge.records.revision = "backup-" + randomId();
        encode = backupEncoder(next, merge.records, (fraction) => { serialized = fraction; });
        return "working";
      }
      if (encoded === undefined) {
        encoded = encode();
        return "working";
      }
      if (write === undefined) {
        write = retireAfter(storage, storage.writeIf(documentName, encoded, before.expected), before.history);
      }
      if (write === undefined || write.failed()) {
        return fail();
      }
      if (write.conflict()) {
        if (stopped) return fail();
        // Something else was saved in between: look again and merge anew.
        clearAttempt();
        return "working";
      }
      if (!write.done()) return "working";
      keep(encoded, valid, merge.records, next);
      return finish();
    }
    // Preview only merges. On import, reserve the second half for ordering,
    // queueing, encoding and the final conditional write.
    function progress() {
      if (state === "done") return 1;
      if (joining) return joining.progress() / (preview ? 1 : 2);
      if (!merge) return 0;
      if (!next) return 0.5;
      if (!encode) return 0.65;
      return 0.75 + 0.24 * serialized;
    }
    return {
      progress,
      added,
      step,
      stop: () => {
        stopped = true;
        if (state === "working" && write === undefined) {
          fail();
        }
      }
    };
  }

  return {
    read,
    planJob: (backup, restore) => add(backup, restore, true),
    plan: (backup, restore) => {
      const job = add(backup, restore, true);
      let status = job.step();
      while (status === "working") status = job.step();
      return status === "done" ? job.added : undefined;
    },
    add
  };
}
