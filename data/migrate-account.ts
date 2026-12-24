import { encodeHistory } from "./history";
import { parseJson } from "ziran";
import { isHex } from "ziran/bytes/hex";
import { sha256 } from "ziran/crypto/sha256";
import { isObject } from "ziran/json/json";
import type { AccountScope } from "ziran/storage/accounts";
import { accountDocuments } from "ziran/storage/accounts";
import type { DocumentStorage, DocumentWrite } from "ziran/storage/documents";
import { validOutbox, enqueue } from "ziran/sync/outbox";
import type { Outbox } from "ziran/sync/outbox";
import { localDate } from "ziran/time/time";
import { encodeDocument, documentName, load } from "./document";
import type { Document } from "./document";
import { indexRows } from "./merge";
import { validAccountDocument, outbox, copies } from "./sync/state";
import { collections, collectionIndex, copyKey, groups } from "./sync/collections";
import { validId } from "waozi/entity/inbe-cursor";
import { decodeAnswers, decodeQuestions } from "./sync/choices";
import { decodeSchedules } from "./sync/schedules";
import { selectUploads } from "./sync/uploads";
import type { QueuedWrite } from "./sync/uploads";
import { canonical, emptyRecords, validate } from "./wire";
import { copyObject } from "ziran/json/json";
import { borrowLimitKey, validBorrowSetting } from "./sync/settings";

const types: Record<string, number> = {
  $habit: 0,
  $habit_day: 1,
  $habit_entry: 2,
  $habit_change: 3,
  $habit_reward: 4,
  $habit_coin: 5,
  $habit_setting: 6
};
const snapshotName = "habits-sqlite-v1.json";

// Accepted migration writes per scope. A pending migration is polled when the
// selection is retried, so the seed is created exactly once.
const pendingMigrations: Record<string, DocumentWrite | undefined> = {};

export function readSqliteRecords(source: Record<string, unknown>) {
  const result = emptyRecords("sqlite");
  result.initialized = true;
  for (let groupIndex = 0; groupIndex < groups.length; groupIndex++) {
    const group = groups[groupIndex];
    const rows = source[group];
    if (!Array.isArray(rows)) {
      return undefined;
    }
    for (let rowIndex = 0; rowIndex < rows.length; rowIndex++) {
      const row = rows[rowIndex];
      if (!isObject(row)) {
        return undefined;
      }
      if (group === "habits") {
        if (typeof row.questions !== "string" || typeof row.schedule !== "string") {
          return undefined;
        }
        row.questions_text = row.questions;
        row.schedule_text = row.schedule;
        row.questions = decodeQuestions(row.questions);
        row.schedules = decodeSchedules(row.schedule);
        row.span_goal = { kind: row.span_goal, low: row.span_low, high: row.span_high };
        const flags = ["counter_enabled", "deactivated", "span", "custom_coins"];
        for (let i = 0; i < flags.length; i++) {
          const key = flags[i];
          if (typeof row[key] !== "number") {
            return undefined;
          }
          row[key] = row[key] !== 0;
        }
      } else if (group === "days") {
        if (typeof row.completed !== "number") {
          return undefined;
        }
        row.completed = row.completed !== 0;
      } else if (group === "entries") {
        if (typeof row.answers !== "string") {
          return undefined;
        }
        row.answers_text = row.answers;
        row.answers = decodeAnswers(row.answers);
      } else if (group === "wallet") {
        if (typeof row.at !== "number" || typeof row.id !== "string") {
          return undefined;
        }
        const date = Number(row.id.slice(6));
        row.local_date =
          row.kind === 3 &&
          row.id.slice(0, 6) === "daily:" &&
          row.id.length === 14 &&
          Math.floor(date) === date
            ? date
            : localDate(row.at);
      }
    }
    result[group] = rows;
  }
  return validate(result, "records") ? result : undefined;
}

function prepare(snapshot: Record<string, unknown>): Document | undefined {
  if (
    !isObject(snapshot.groups) ||
    !Array.isArray(snapshot.pending) ||
    !Array.isArray(snapshot.copies) ||
    !Array.isArray(snapshot.receipts)
  ) {
    return undefined;
  }
  const records = readSqliteRecords(snapshot.groups);
  if (records === undefined) {
    return undefined;
  }
  const outbox: Outbox = { version: 1, next: 1, writes: [] };
  const indices = groups.map((group) => indexRows(records[group] as unknown[], group));
  for (let i = 0; i < snapshot.pending.length; i++) {
    const pending = snapshot.pending[i];
    if (
      !isObject(pending) ||
      typeof pending.seq !== "number" ||
      pending.seq < outbox.next ||
      typeof pending.entity_id !== "string"
    ) {
      return undefined;
    }
    outbox.next = pending.seq + 1;
    const index = types["$" + String(pending.entity_type)];
    if (index === undefined) {
      return undefined;
    }
    const id =
      index === 1
        ? pending.entity_id + ":" + String(pending.local_date)
        : pending.entity_id;
    const at = indices[index]["$" + id];
    // The original uploader discards entries for removed rows and remote deletions.
    if (at === undefined) {
      continue;
    }
    const row = (records[groups[index]] as Record<string, unknown>[])[at];
    if (
      index !== 1 &&
      index !== 6 &&
      row.deleted_at !== 0 &&
      pending.allow_delete !== 1
    ) {
      continue;
    }
    const write: QueuedWrite = {
      sequence: pending.seq,
      collection: collections[index],
      id,
      document: JSON.stringify(row)
    };
    if (row.updated_at === 0) {
      if (typeof pending.queued_at !== "number" || pending.queued_at <= 0) {
        return undefined;
      }
      write.queued_at = pending.queued_at;
    }
    outbox.writes.push(write);
  }
  const syncCopies: Record<string, string> = {};
  for (let i = 0; i < snapshot.copies.length; i++) {
    const copy = snapshot.copies[i];
    if (
      !Array.isArray(copy) ||
      copy.length !== 3 ||
      typeof copy[0] !== "string" ||
      collectionIndex(copy[0]) < 0 ||
      typeof copy[1] !== "string" ||
      !validId(copy[1]) ||
      typeof copy[2] !== "string"
    ) {
      return undefined;
    }
    const parsed = parseJson(copy[2]);
    if (!parsed.ok || !isObject(parsed.value)) {
      return undefined;
    }
    syncCopies[copyKey(copy[0], copy[1])] = copy[2];
  }
  const legacyReceipts: Record<string, unknown> = {};
  for (let i = 0; i < snapshot.receipts.length; i++) {
    const receipt = snapshot.receipts[i];
    if (
      !Array.isArray(receipt) ||
      receipt.length !== 3 ||
      typeof receipt[0] !== "string" ||
      typeof receipt[1] !== "string" ||
      !isHex(receipt[1], 64) ||
      typeof receipt[2] !== "string" ||
      !isHex(receipt[2], 64)
    ) {
      return undefined;
    }
    legacyReceipts["$" + receipt[0]] = { request: receipt[1], revision: receipt[2] };
  }
  if (
    !validOutbox(outbox) ||
    selectUploads(outbox, syncCopies, outbox.writes.length) === undefined ||
    !validate(records, "rows")
  ) {
    return undefined;
  }
  records.revision = sha256(JSON.stringify(canonical(records, "rows")));
  const document = {
    version: 1,
    records: JSON.stringify(records),
    receipts: {},
    legacyReceipts,
    serverVersion: snapshot.serverVersion,
    syncCopies,
    outbox
  };
  return validAccountDocument(document) ? document : undefined;
}

export function abandonAccountMigration(scope: AccountScope) {
  pendingMigrations[scope.owner + "\n" + scope.node] = undefined;
}

export function migrateAccount(
  storage: DocumentStorage,
  scope: AccountScope
): "ok" | "pending" | "failed" {
  const scoped = accountDocuments(storage, scope);
  const key = scope.owner + "\n" + scope.node;
  const held = pendingMigrations[key];
  if (held !== undefined) {
    if (held.done()) {
      pendingMigrations[key] = undefined;
      return "ok";
    }
    if (held.failed()) {
      pendingMigrations[key] = undefined;
      return "failed";
    }
    if (held.conflict()) {
      pendingMigrations[key] = undefined;
      return "pending";
    }
    return "pending";
  }
  const current = scoped.read(documentName);
  if (!current.ok) {
    return "failed";
  }
  if (!current.missing) {
    const before = load(scoped, validAccountDocument);
    if (before.status !== "ok" || before.expected === undefined) {
      return "failed";
    }
    if (before.document.habitSettingsQueued === true) {
      return "ok";
    }
    const next = copyObject(before.document) as Document;
    const pending = outbox(before.document);
    const collection = collections[6];
    const writes = [];
    let queued =
      copies(before.document)[copyKey(collection, borrowLimitKey)] !== undefined;
    for (let i = 0; i < pending.writes.length; i++) {
      if (
        pending.writes[i].collection === collection &&
        pending.writes[i].id === borrowLimitKey
      ) {
        queued = true;
      }
    }
    for (let i = 0; !queued && i < before.records.settings.length; i++) {
      const row = before.records.settings[i];
      if (validBorrowSetting(row) && row.updated_at > 0) {
        // Upgrade an existing allowance without changing its value or clock.
        writes.push({ collection, id: borrowLimitKey, document: JSON.stringify(row) });
      }
    }
    const updated = enqueue(pending, writes);
    if (updated === undefined) {
      return "failed";
    }
    next.outbox = updated;
    next.habitSettingsQueued = true;
    const text = before.history ? encodeHistory({ document: next, records: before.records }, before.history)
      : encodeDocument(next, before.records);
    const write = scoped.writeIf(documentName, text, before.expected);
    if (write === undefined || write.failed()) {
      return "failed";
    }
    if (write.conflict()) {
      return "pending";
    }
    if (write.done()) {
      return "ok";
    }
    pendingMigrations[key] = write;
    return "pending";
  }
  const source = scoped.read(snapshotName);
  if (!source.ok) {
    return "failed";
  }
  if (source.missing) {
    return "ok";
  }
  const parsed = parseJson(source.text);
  if (
    !parsed.ok ||
    !isObject(parsed.value) ||
    parsed.value.version !== 1 ||
    parsed.value.owner !== scope.owner ||
    parsed.value.node !== scope.node ||
    typeof parsed.value.serverVersion !== "number"
  ) {
    return "failed";
  }
  const document = prepare(parsed.value);
  if (document === undefined) {
    return "failed";
  }
  const write = scoped.writeIf(documentName, JSON.stringify(document), {
    missing: true
  });
  if (write === undefined) {
    return "failed";
  }
  if (write.conflict()) {
    // Another tab migrated this scope first; its durable document wins and
    // the regular account flow validates it.
    return "ok";
  }
  if (write.done()) {
    return "ok";
  }
  if (write.failed()) {
    return "failed";
  }
  pendingMigrations[key] = write;
  return "pending";
}
