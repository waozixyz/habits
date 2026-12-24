import { enqueue } from "ziran/sync/outbox";
import type { Outbox, PendingWrite, Write } from "ziran/sync/outbox";
import { backupBatch } from "./backup";
import type { BackupState } from "./backup";
import { rowId } from "./merge";
import type { Records } from "./records";
import { collections, groups, copyKey } from "./sync/collections";
import { validBorrowSetting } from "./sync/settings";
import { encodeUpload } from "./sync/uploads";
import type { QueuedWrite } from "./sync/uploads";

// Imported edits already contain the final rows. Allocate fresh sequences in
// batches, then retain unrelated writes ahead of them in their original order.
export function backupQueue(
  before: Outbox,
  changes: Records,
  peers: Record<string, string>
) {
  const result: Outbox = { ...before, writes: [] },
    added: PendingWrite[] = [],
    latest: Record<string, number> = {};
  let group = 0,
    cursor = 0,
    old = 0,
    fresh = 0;
  function step(): BackupState {
    if (group < groups.length) {
      const batch: Write[] = [];
      let left = backupBatch;
      while (group < groups.length && left > 0) {
        const name = groups[group],
          rows = changes[name] as Record<string, unknown>[];
        while (cursor < rows.length && left > 0) {
          const row = rows[cursor++];
          left--;
          if (name !== "settings" || validBorrowSetting(row)) {
            batch.push({
              collection: collections[group],
              id: rowId(row, name),
              document: JSON.stringify(row)
            });
          }
        }
        if (cursor === rows.length) {
          group++;
          cursor = 0;
        }
      }
      const queued = enqueue({ ...result, writes: [] }, batch);
      if (queued === undefined) return "failed";
      result.next = queued.next;
      for (const item of queued.writes) {
        latest[copyKey(item.collection, item.id)] = item.sequence;
        added.push(item);
      }
      return "working";
    }
    let left = backupBatch;
    while (old < before.writes.length) {
      if (left-- === 0) return "working";
      const item = before.writes[old++];
      if (latest[copyKey(item.collection, item.id)] === undefined)
        result.writes.push(item);
    }
    while (fresh < added.length) {
      if (left-- === 0) return "working";
      const item = added[fresh++] as QueuedWrite,
        key = copyKey(item.collection, item.id);
      if (latest[key] !== item.sequence) continue;
      // A timestamp-less row must not outrank a dated edit.
      item.queued_at = 1;
      if (encodeUpload(item, peers[key] ?? "") === undefined) return "failed";
      result.writes.push(item);
    }
    return "done";
  }
  return { step, result };
}
