import { encodeHistory } from "./history";
import { randomId } from "ziran";
import { accountDocuments } from "ziran/storage/accounts";
import type { AccountScope } from "ziran/storage/accounts";
import type { DocumentStorage, DocumentWrite } from "ziran/storage/documents";
import { acknowledge as acknowledgeWrites } from "ziran/sync/outbox";
import { copyObject } from "ziran/json/json";
import { encodeDocument, documentName, keep, load, prepareDocument } from "./document";
import type { Document, Prepared, Snapshot } from "./document";
import { createStore } from "./store";
import { createLegacyImporter } from "./legacy-import";
import { mergeAccountRecords } from "./order";
import { queueChanges } from "./queue";
import type { Commit, DayRecord, Records } from "./records";
import { dayEdit, rowFinder } from "./merge";
import { groups } from "./sync/collections";
import { hasParts, noteTimes } from "./sync/fields";
import { noteShare } from "./sync/shares";
import type { Status } from "./endpoints";
import { selectUploads } from "./sync/uploads";
import type { Upload } from "waozi/entity/inbe-sync";
import { validAccountDocument, outbox, copies, prepareRows } from "./sync/state";
import { createExchange } from "./sync/exchange";

// Mark what this device changed, so that a sync can keep it beside the changes of
// other devices. The merge made new rows for the changes, so they can be written to.
function noteChanges(
  before: Records,
  records: Records,
  changes: Records,
  device: string
) {
  for (let index = 0; index < groups.length; index++) {
    const group = groups[index],
      patch = changes[group] as Record<string, unknown>[];
    if (patch.length === 0 || (index !== 1 && !hasParts(index))) {
      continue;
    }
    const rows = records[group] as Record<string, unknown>[],
      old = before[group] as Record<string, unknown>[],
      find = rowFinder(rows, group, patch.length),
      edit = index === 1 ? dayEdit(records.days) : undefined,
      findOld = edit === undefined ? rowFinder(old, group, patch.length) : undefined;
    for (const change of patch) {
      const row = rows[find(change)],
        at = findOld === undefined ? -1 : findOld(change),
        previous = edit !== undefined ? edit.previous : at < 0 ? undefined : old[at];
      if (index !== 1) {
        noteTimes(previous, row, index);
        continue;
      }
      const day = row as DayRecord,
        habit =
          records.habits[rowFinder(records.habits, "habits", 1)({ id: day.habit_id })];
      noteShare(
        previous as DayRecord | undefined,
        day,
        habit !== undefined && habit.counter_enabled,
        device
      );
    }
  }
}

function prepareAccountDocument(
  before: Snapshot,
  change: Commit,
  revision: string,
  enqueue: boolean
): Prepared | undefined {
  const prepared = prepareRows(change.records);
  if (prepared === undefined) {
    return undefined;
  }
  const records = mergeAccountRecords(
    before.records,
    prepared,
    revision,
    Math.floor(Date.now() / 1000)
  );
  const device =
    typeof before.document.device === "string" ? before.document.device : randomId();
  noteChanges(before.records, records, change.records, device);
  const next = prepareDocument(before.document, records, change.records, change.id);
  if (next === undefined) {
    return undefined;
  }
  next.document.device = device;
  if (!enqueue) {
    return next;
  }
  const queued = queueChanges(outbox(before.document), records, change.records);
  if (queued === undefined) {
    return undefined;
  }
  next.document.outbox = queued;
  return next;
}
// A store captures one owner/server pair. Account switching creates another
// store; it never renames, imports or writes the standalone guest document.
export function createAccountStore(
  storage: DocumentStorage,
  scope: AccountScope,
  enqueue = true
) {
  const scoped = accountDocuments(storage, scope),
    store = createStore(
      scoped,
      (before, change, revision) =>
        prepareAccountDocument(before, change, revision, enqueue),
      validAccountDocument
    );
  // The outbox acknowledgment write. It is accepted once and polled on the
  // following calls until it is durable.
  let ack: DocumentWrite | undefined;
  function uploads(limit: number): { status: Status; writes: Upload[] } {
    if (Math.floor(limit) !== limit || limit < 0 || limit > 9007199254740991) {
      return { status: "invalid", writes: [] };
    }
    const before = load(scoped, validAccountDocument);
    if (before.status !== "ok") {
      return { status: before.status, writes: [] };
    }
    const writes = selectUploads(
      outbox(before.document),
      copies(before.document),
      limit
    );
    return writes === undefined
      ? { status: "failed", writes: [] }
      : { status: "ok", writes };
  }
  function acknowledge(sequences: number[]): Status | "pending" {
    if (ack !== undefined) {
      if (ack.done()) {
        ack = undefined;
      } else if (ack.failed()) {
        ack = undefined;
        return "failed";
      } else if (ack.conflict()) {
        ack = undefined;
        return "conflict";
      } else {
        return "pending";
      }
    }
    const before = load(scoped, validAccountDocument);
    if (before.status !== "ok") {
      return before.status;
    }
    const pending = outbox(before.document),
      queued = acknowledgeWrites(pending, sequences);
    if (queued === undefined) {
      return "invalid";
    }
    if (queued === pending) {
      return "ok";
    }
    const next = copyObject(before.document) as Document;
    next.outbox = queued;
    if (before.expected === undefined) {
      return "failed";
    }
    const text = before.history
      ? encodeHistory({ document: next, records: before.records }, before.history)
      : encodeDocument(next, before.records),
      write = scoped.writeIf(documentName, text, before.expected);
    if (write === undefined) {
      return "failed";
    }
    keep(text, validAccountDocument, before.records, next, before.history, scoped);
    if (write.done()) {
      return "ok";
    }
    if (write.failed()) {
      return "failed";
    }
    if (write.conflict()) {
      return "conflict";
    }
    ack = write;
    return "pending";
  }
  // The server keeps only the newer row, so an upload can replace one from another
  // device that this one has not seen. Look first; the upload follows at once.
  let looked = 0;
  function startSync(upload = true, limit?: number) {
    const started = createExchange(
        scoped,
        upload && Math.abs(Date.now() - looked) < 10000,
        limit
      ),
      exchange = started.exchange;
    if (exchange === undefined) {
      return started;
    }
    const finish = () => {
      const status = exchange.finish();
      if (status === "ok") {
        looked = Date.now();
      }
      return status;
    };
    return { status: started.status, exchange: { ...exchange, finish } };
  }
  return {
    read: store.read,
    commit: store.commit,
    commitResult: store.commitResult,
    importLegacy: createLegacyImporter(scoped, true),
    uploads,
    acknowledge,
    startSync
  };
}
