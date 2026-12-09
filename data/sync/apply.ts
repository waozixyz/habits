import { parseJson } from "ziran";
import { copyObject } from "../../../../../modules/json/json";
import { sha256 } from "../../../../../modules/crypto/sha256";
import type { Outbox, PendingWrite } from "../../../../../modules/sync/outbox";
import type { RemoteWrite } from "../../../../../modules/sync/inbox";
import type { Records } from "../records";
import { canonical, validate } from "../wire";
import { indexRows } from "../merge";
import { orderRecords } from "../order";
import { collectionIndex, collections, copyKey, groups, schemas } from "./collections";
import { remoteIds, duplicateIds, mergeIds } from "./reconcile";
import { applyRows, habitFields } from "./rows";
import type { QueuedWrite } from "./uploads";

function refresh(outbox: Outbox, records: Records): Outbox | undefined {
  const indices: Record<string, number>[] = [],
    writes: PendingWrite[] = [];
  for (let i = 0; i < groups.length; i++) {
    indices.push(indexRows(records[groups[i]] as unknown[], groups[i]));
  }
  for (let i = 0; i < outbox.writes.length; i++) {
    const write = outbox.writes[i],
      index = collectionIndex(write.collection);
    if (index < 0) {
      return undefined;
    }
    const at = indices[index]["$" + write.id];
    if (at === undefined) {
      return undefined;
    }
    const row = (records[groups[index]] as Record<string, unknown>[])[at];
    if (index !== 1 && (row.deleted_at as number) > 0) {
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
  const first = applyRows(before, pending, incoming, false);
  if (first === undefined) {
    return undefined;
  }
  const renamed = mergeIds(first, pending, remoteIds(first, habits), now);
  if (renamed === undefined) {
    return undefined;
  }
  const second = applyRows(renamed.records, renamed.outbox, incoming, true);
  if (second === undefined) {
    return undefined;
  }
  const filled = habitFields(second, habits, refill, today),
    merged = mergeIds(filled, renamed.outbox, duplicateIds(filled), now);
  if (merged === undefined) {
    return undefined;
  }
  const records = orderRecords(merged.records),
    outbox = refresh(merged.outbox, records),
    retained = copyObject(copies) as Record<string, string>;
  records.initialized = true;
  if (outbox === undefined || !validate(records, "rows")) {
    return undefined;
  }
  for (let i = 0; i < incoming.length; i++) {
    if (incoming[i].deleted_at === 0) {
      retained[copyKey(incoming[i].collection, incoming[i].id)] = incoming[i].document;
    }
  }
  records.revision = sha256(JSON.stringify(canonical(records, "rows")));
  return { records, outbox, copies: retained };
}
