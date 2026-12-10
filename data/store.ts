import { isObject } from "ziran/json/json";
import { sha256 } from "ziran/crypto-module/sha256";
import type { DocumentStorage, DocumentWrite } from "ziran/storage/documents";
import { documentName, keep, load, prepareDocument } from "./document";
import type { Document, Prepared, Snapshot } from "./document";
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
  ) => Prepared | undefined,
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
            change.records,
            change.id
          )
        : prepare(before, change, revision);
    if (next === undefined) {
      return { status: "invalid", revision: "" };
    }
    if (before.expected === undefined) {
      return { status: "failed", revision: "" };
    }
    const text = JSON.stringify(next.document),
      write = storage.writeIf(documentName, text, before.expected);
    if (write === undefined || write.failed()) {
      return { status: "failed", revision: "" };
    }
    if (write.conflict()) {
      return { status: "conflict", revision: "" };
    }
    if (valid === undefined || valid(next.document)) {
      keep(text, valid, next.records, next.document);
    }
    return write.done()
      ? { status: "ok", revision }
      : { status: "ok", revision, write };
  }
  return { read, commit };
}
