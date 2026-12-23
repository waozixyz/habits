import { parseJson } from "ziran";
import { copyObject } from "ziran/json/json";
import { sha256 } from "ziran/crypto/sha256";
import { enqueue } from "ziran/sync/outbox";
import type { Outbox, PendingWrite, Write } from "ziran/sync/outbox";
import type { RemoteWrite } from "ziran/sync/inbox";
import type { Records } from "../records";
import { canonical, validate } from "../wire";
import { indexRows } from "../merge";
import { orderRecords } from "../order";
import { collectionIndex, collections, copyKey, groups, schemas } from "./collections";
import { remoteIds, duplicateIds, mergeIds } from "./reconcile";
import { applyRows, habitFields } from "./rows";
import type { QueuedWrite } from "./uploads";

function refresh(outbox: Outbox, records: Records): Outbox | undefined {
  if (!outbox.writes.length) {
    return outbox;
  }
  const indices: Record<string, Record<string, number>> = {},
    writes: PendingWrite[] = [];
  for (let i = 0; i < outbox.writes.length; i++) {
    const write = outbox.writes[i],
      index = collectionIndex(write.collection);
    if (index < 0) {
      return undefined;
    }
    const group = groups[index];
    if (indices[group] === undefined) {
      indices[group] = indexRows(records[group] as unknown[], group);
    }
    const at = indices[group]["$" + write.id];
    if (at === undefined) {
      return undefined;
    }
    const row = (records[groups[index]] as Record<string, unknown>[])[at];
    if (index !== 1 && index !== 6 && (row.deleted_at as number) > 0) {
      const queued = parseJson(write.document);
      if (!queued.ok || !validate(queued.value, schemas[index])) {
        return undefined;
      }
      // A peer tombstone can supersede a queued live edit. Retire that edit
      // without turning it into a locally authorized deletion. Explicit local
      // deletions, including reconciliation writes, already carry a tombstone.
      if ((queued.value as Record<string, unknown>).deleted_at === 0) {
        continue;
      }
    }
    const refreshed = copyObject(write as QueuedWrite) as QueuedWrite;
    refreshed.document = JSON.stringify(row);
    writes.push(refreshed);
  }
  const result = copyObject(outbox) as Outbox;
  result.writes = writes;
  return result;
}

export function applyInbox(
  before: Records,
  pending: Outbox,
  copies: Record<string, string>,
  incoming: RemoteWrite[],
  refill: boolean,
  now: number,
  today: number
): { records: Records; outbox: Outbox; copies: Record<string, string> } | undefined {
  const habits: Record<string, unknown>[] = [];
  for (let i = 0; i < incoming.length; i++) {
    if (incoming[i].collection === collections[0] && incoming[i].deleted_at === 0) {
      habits.push(parseJson(incoming[i].document).value as Record<string, unknown>);
    }
  }
  const days: Write[] = [],
    first = applyRows(before, pending, incoming, false, days);
  const queued = first === undefined ? undefined : enqueue(pending, days);
  if (first === undefined || queued === undefined) {
    return undefined;
  }
  const renamed = mergeIds(first, queued, remoteIds(first, habits), now);
  if (renamed === undefined) {
    return undefined;
  }
  const rows: Write[] = [],
    second = applyRows(renamed.records, renamed.outbox, incoming, true, rows);
  const waiting = second === undefined ? undefined : enqueue(renamed.outbox, rows);
  if (second === undefined || waiting === undefined) {
    return undefined;
  }
  const filled = habitFields(second, habits, refill, today),
    merged = mergeIds(filled, waiting, duplicateIds(filled), now);
  if (merged === undefined) {
    return undefined;
  }
  const records = orderRecords(merged.records),
    outbox = refresh(merged.outbox, records),
    retained: Record<string, string> = incoming.length
      ? (copyObject(copies) as Record<string, string>)
      : copies;
  records.initialized = true;
  // Acknowledging our own write can move the server cursor without changing
  // any local row. Keep the validated snapshot and its optimistic revision.
  let unchanged = before.initialized;
  for (let i = 0; i < groups.length; i++) {
    unchanged = unchanged && records[groups[i]] === before[groups[i]];
  }
  if (outbox === undefined || (!unchanged && !validate(records, "rows"))) {
    return undefined;
  }
  for (let i = 0; i < incoming.length; i++) {
    if (incoming[i].deleted_at === 0) {
      retained[copyKey(incoming[i].collection, incoming[i].id)] = incoming[i].document;
    }
  }
  if (unchanged) {
    return { records: before, outbox, copies: retained };
  }
  records.revision = sha256(JSON.stringify(canonical(records, "rows")));
  return { records, outbox, copies: retained };
}
