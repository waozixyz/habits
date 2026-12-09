import { accountDocuments } from "../../../../modules/storage/accounts";
import type { AccountScope } from "../../../../modules/storage/accounts";
import type {
  DocumentStorage,
  DocumentWrite
} from "../../../../modules/storage/documents";
import { acknowledge as acknowledgeWrites } from "../../../../modules/sync/outbox";
import { copyObject } from "../../../../modules/json/json";
import { documentName, load, prepareDocument } from "./document";
import type { Document, Snapshot } from "./document";
import { createStore } from "./store";
import { mergeRecords } from "./merge";
import { orderRecords } from "./order";
import { queueChanges } from "./queue";
import type { Commit, Records } from "./records";
import { emptyRecords } from "./wire";
import type { Status } from "./endpoints";
import { selectUploads } from "./sync/uploads";
import type { Upload } from "./sync/uploads";
import { validAccountDocument, outbox, copies, prepareRows } from "./sync/state";
import { createExchange } from "./sync/exchange";
import type { Exchange } from "./sync/exchange";

export interface AccountSyncStore {
  uploads: (limit: number) => { status: Status; writes: Upload[] };
  startSync: (upload?: boolean) => { status: Status; exchange: Exchange | undefined };
}

function prepareAccountDocument(
  before: Snapshot,
  change: Commit,
  revision: string
): Document | undefined {
  const prepared = prepareRows(change.records);
  if (prepared === undefined) {
    return undefined;
  }
  const records = orderRecords(
    mergeRecords(before.records, prepared, revision, Math.floor(Date.now() / 1000))
  );
  const next = prepareDocument(before.document, records, change.id);
  if (next === undefined) {
    return undefined;
  }
  const queued = queueChanges(outbox(before.document), records, change.records);
  if (queued === undefined) {
    return undefined;
  }
  next.outbox = queued;
  return next;
}
// A store captures one owner/server pair. Account switching creates another
// store; it never renames, imports or writes the standalone guest document.
export function createAccountStore(storage: DocumentStorage, scope: AccountScope) {
  const scoped = accountDocuments(storage, scope),
    store = createStore(scoped, prepareAccountDocument, validAccountDocument);
  // The outbox acknowledgment write. It is accepted once and polled on the
  // following calls until it is durable.
  let ack: DocumentWrite | undefined;
  function syncedRead(): { status: Status; records: Records } {
    const before = load(scoped, validAccountDocument);
    if (before.status === "ok" && before.document.serverVersion === undefined) {
      return { status: "unavailable", records: emptyRecords("") };
    }
    return { status: before.status, records: before.records };
  }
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
    const write = scoped.writeIf(documentName, JSON.stringify(next), before.expected);
    if (write === undefined) {
      return "failed";
    }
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
  function startSync(upload = true) {
    return createExchange(scoped, upload);
  }
  return {
    read: store.read,
    syncedRead,
    commit: store.commit,
    uploads,
    acknowledge,
    startSync
  };
}
