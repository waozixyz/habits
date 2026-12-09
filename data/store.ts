import { isObject } from "../../../../modules/json/json";
import { sha256 } from "../../../../modules/crypto/sha256";
import type {
  DocumentStorage,
  DocumentWrite
} from "../../../../modules/storage/documents";
import { documentName, load, prepareDocument } from "./document";
import type { Document, Snapshot } from "./document";
import { mergeRecords } from "./merge";
import { encodeCommit, validate } from "./wire";
import type { Records, Commit } from "./records";
import type { Status } from "./endpoints";

export function createStore(
  storage: DocumentStorage,
  prepare?: (
    before: Snapshot,
    change: Commit,
    revision: string
  ) => Document | undefined,
  valid?: (document: Document) => boolean
) {
  function read(): { status: Status; records: Records } {
    const result = load(storage, valid);
    return { status: result.status, records: result.records };
  }
  function commit(change: Commit): {
    status: Status;
    revision: string;
    write?: DocumentWrite;
  } {
    if (!change.id || !change.base || !validate(change.records, "rows")) {
      return { status: "invalid", revision: "" };
    }
    const revision = sha256(encodeCommit(change)),
      before = load(storage, valid);
    if (before.status !== "ok") {
      return { status: before.status, revision: "" };
    }
    const previous = before.document.receipts[change.id];
    if (previous !== undefined) {
      if (typeof previous !== "string") {
        return { status: "failed", revision: "" };
      }
      return previous === revision
        ? { status: "ok", revision }
        : { status: "conflict", revision: "" };
    }
    const legacy = before.document.legacyReceipts;
    if (isObject(legacy)) {
      const receipt = legacy["$" + change.id];
      if (isObject(receipt) && typeof receipt.revision === "string") {
        return receipt.request === revision
          ? { status: "ok", revision: receipt.revision }
          : { status: "conflict", revision: "" };
      }
    }
    if (before.records.revision !== change.base) {
      return { status: "conflict", revision: "" };
    }
    const next =
      prepare === undefined
        ? prepareDocument(
            before.document,
            mergeRecords(before.records, change.records, revision),
            change.id
          )
        : prepare(before, change, revision);
    if (next === undefined) {
      return { status: "invalid", revision: "" };
    }
    if (before.expected === undefined) {
      return { status: "failed", revision: "" };
    }
    const write = storage.writeIf(documentName, JSON.stringify(next), before.expected);
    if (write === undefined || write.failed()) {
      return { status: "failed", revision: "" };
    }
    if (write.conflict()) {
      return { status: "conflict", revision: "" };
    }
    return write.done()
      ? { status: "ok", revision }
      : { status: "ok", revision, write };
  }
  return { read, commit };
}
