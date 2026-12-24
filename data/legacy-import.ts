import { retireAfter } from "./history";
import { copyObject, isObject } from "ziran/json/json";
import type { DocumentStorage, DocumentWrite } from "ziran/storage/documents";
import { breezeImportRows } from "../imports/breeze-rows";
import type { LegacyHabitsBatch } from "../imports/breeze-contract";
import { encodeDocument, documentName, load } from "./document";
import type { Document } from "./document";
import { mergeRecords } from "./merge";
import { orderRecords } from "./order";
import { queueChanges } from "./queue";
import { copies, outbox, validAccountDocument } from "./sync/state";
import { copyKey } from "./sync/collections";
import { encodeUpload } from "./sync/uploads";
import type { Status } from "./endpoints";

export interface LegacyImportResult {
  status: Status | "pending";
  changed: boolean;
}

/** Import rows, the receipt and any account uploads in one conditional write. */
export function createLegacyImporter(storage: DocumentStorage, account: boolean) {
  let pending: { id: string; write: DocumentWrite; changed: boolean } | undefined;
  return (batch: LegacyHabitsBatch): LegacyImportResult => {
    if (pending !== undefined) {
      const held = pending;
      if (held.write.done()) {
        pending = undefined;
        if (held.id === batch.id) {
          return { status: "ok", changed: held.changed };
        }
      } else if (held.write.failed() || held.write.conflict()) {
        pending = undefined;
        if (held.id === batch.id) {
          return {
            status: held.write.failed() ? "failed" : "conflict",
            changed: false
          };
        }
      } else {
        return { status: "pending", changed: false };
      }
    }
    const before = load(storage, account ? validAccountDocument : undefined);
    if (before.status !== "ok") {
      return { status: before.status, changed: false };
    }
    if (before.expected === undefined) {
      return { status: "failed", changed: false };
    }
    const receipts = before.document.breezeImportReceipts;
    if (receipts !== undefined && !isObject(receipts)) {
      return { status: "failed", changed: false };
    }
    if (receipts?.[batch.id] === true) {
      return { status: "ok", changed: false };
    }
    const rows = breezeImportRows(before.records, batch.records);
    const next = copyObject(before.document) as Document;
    const saved = copyObject(receipts ?? {});
    saved[batch.id] = true;
    next.breezeImportReceipts = saved;
    if (rows !== undefined || before.expected.missing) {
      const records =
        rows === undefined
          ? before.records
          : orderRecords(mergeRecords(before.records, rows, batch.id));
      next.records = JSON.stringify(records);
      if (account && batch.syncEnabled !== false && rows !== undefined) {
        const previous = outbox(before.document);
        // Original zero timestamps stay zero on disk. Date their uploads at
        // the first valid second so they cannot outrank newer account edits.
        const queued = queueChanges(previous, records, rows, 1);
        if (queued === undefined) {
          return { status: "invalid", changed: false };
        }
        const peers = copies(before.document);
        for (let i = 0; i < queued.writes.length; i++) {
          const write = queued.writes[i];
          if (
            write.sequence >= previous.next &&
            encodeUpload(write, peers[copyKey(write.collection, write.id)] ?? "") ===
              undefined
          ) {
            return { status: "invalid", changed: false };
          }
        }
        next.outbox = queued;
      }
    }
    const write = retireAfter(storage,
      storage.writeIf(documentName, encodeDocument(next, before.records), before.expected), before.history);
    if (write === undefined || write.failed()) {
      return { status: "failed", changed: false };
    }
    if (write.conflict()) {
      return { status: "conflict", changed: false };
    }
    const changed = rows !== undefined;
    if (write.done()) {
      return { status: "ok", changed };
    }
    pending = { id: batch.id, write, changed };
    return { status: "pending", changed: false };
  };
}
