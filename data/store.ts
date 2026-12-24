import { isObject } from "ziran/json/json";
import { sha256 } from "ziran/crypto/sha256";
import type { DocumentStorage } from "ziran/storage/documents";
import { documentName, keep, latestSnapshot, load, prepareDocument } from "./document";
import type { Document, Prepared, Snapshot } from "./document";
import { snapshotEncoder } from "./snapshot";
import { mergeRecords } from "./merge";
import { encodeCommit, validate } from "./wire";
import type { Records, Commit } from "./records";
import type { Status } from "./endpoints";
import type { RecordReceipt } from "./contracts";

export function createStore(
  storage: DocumentStorage,
  prepare?: (
    before: Snapshot,
    change: Commit,
    revision: string
  ) => Prepared | undefined,
  valid?: (document: Document) => boolean
) {
  const owned = prepare === undefined,
    encodeSnapshot = snapshotEncoder();
  let last: Snapshot | undefined;
  let written = false;
  function current(): Snapshot {
    const snapshot = load(storage, valid);
    last = snapshot.status === "ok" ? snapshot : undefined;
    return snapshot;
  }
  function read(): { status: Status; records: Records } {
    if (written && last !== undefined) {
      written = false;
      return { status: "ok", records: last.records };
    }
    written = false;
    const result = current();
    return { status: result.status, records: result.records };
  }
  function attempt(
    change: Commit,
    revision: string,
    before: Snapshot,
    guess: boolean
  ): RecordReceipt | undefined {
    if (before.status !== "ok") {
      return guess ? undefined : { status: before.status, revision: "" };
    }
    const previous = before.document.receipts[change.id];
    if (previous !== undefined) {
      if (guess) {
        return undefined;
      }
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
        if (guess) {
          return undefined;
        }
        return receipt.request === revision
          ? { status: "ok", revision: receipt.revision }
          : { status: "conflict", revision: "" };
      }
    }
    if (before.records.revision !== change.base) {
      return guess ? undefined : { status: "conflict", revision: "" };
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
      return guess ? undefined : { status: "invalid", revision: "" };
    }
    if (before.expected === undefined) {
      return guess ? undefined : { status: "failed", revision: "" };
    }
    const text = encodeSnapshot(next),
      write = storage.writeIf(documentName, text, before.expected);
    if (write === undefined || write.failed()) {
      last = undefined;
      return { status: "failed", revision: "" };
    }
    if (write.conflict()) {
      last = undefined;
      return guess ? undefined : { status: "conflict", revision: "" };
    }
    if (valid === undefined || valid(next.document)) {
      keep(text, valid, next.records, next.document);
      last = {
        status: "ok",
        records: next.records,
        document: next.document,
        expected: { text }
      };
    } else {
      last = undefined;
    }
    if (write.done()) {
      written = owned && last !== undefined;
      return { status: "ok", revision };
    }
    const accepted = last;
    if (!owned || accepted === undefined) {
      return { status: "ok", revision, write, preview: accepted?.records };
    }
    // The receipt confirms these exact bytes. As for synchronous guest writes,
    // consume the cached result once, only if nothing has superseded it.
    let settled = false;
    return {
      status: "ok",
      revision,
      preview: accepted.records,
      write: {
        done: () => {
          if (!write.done()) return false;
          if (!settled) {
            settled = true;
            if (last === accepted && latestSnapshot(accepted)) written = true;
          }
          return true;
        },
        failed: () => write.failed(),
        conflict: () => write.conflict()
      }
    };
  }
  function commit(change: Commit): RecordReceipt {
    if (!change.id || !change.base || !validate(change.records, "rows")) {
      return { status: "invalid", revision: "" };
    }
    const revision = sha256(encodeCommit(change));
    written = false;
    if (last !== undefined && (owned || latestSnapshot(last))) {
      const guessed = attempt(change, revision, last, true);
      if (guessed !== undefined) {
        return guessed;
      }
    }
    return attempt(change, revision, current(), false)!;
  }
  function commitResult(id: string, revision: string): RecordReceipt {
    const before = load(storage, valid);
    if (before.status !== "ok") {
      return { status: before.status, revision: "" };
    }
    const saved = before.document.receipts[id];
    if (saved === undefined) {
      return { status: "missing", revision: "" };
    }
    return saved === revision
      ? { status: "ok", revision }
      : { status: "conflict", revision: "" };
  }
  return { read, commit, commitResult };
}
