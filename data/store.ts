import { encodeHistory, historyLimit, historyPrefix, planHistory, retireAfter, type History } from "./history";
import { isObject } from "ziran/json/json";
import { sha256 } from "ziran/crypto/sha256";
import type { DocumentStorage, DocumentWrite } from "ziran/storage/documents";
import { documentName, keep, latestSnapshot, load, prepareDocument } from "./document";
import type { Document, Prepared, Snapshot } from "./document";
import { snapshotEncoder } from "./snapshot";
import { dayEdit, mergeRecords } from "./merge";
import { encodeCommit, validate } from "./wire";
import type { Records, Commit } from "./records";
import type { Status } from "./endpoints";
import type { RecordReceipt } from "./contracts";

// A one-day delta still copies the escaped habit definitions and receipts.
// Keep only short headers on the input path, including on the first checkpoint.
const immediateHeaderLimit = 32 * 1024;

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
  let readVersion: string | undefined;
  function current(): Snapshot {
    readVersion = undefined;
    const snapshot = load(storage, valid, true, encodeSnapshot);
    last = snapshot.status === "ok" ? snapshot : undefined;
    return snapshot;
  }
  function read(): { status: Status; records: Records } {
    if (written && last !== undefined) {
      written = false;
      return { status: "ok", records: last.records };
    }
    written = false;
    // Link changes can refresh the host immediately after connecting. Reuse
    // only a stable read of this store. Commits always retain their byte CAS.
    const version = storage.version?.([documentName]);
    if (version !== undefined && version === readVersion && last && latestSnapshot(last)) {
      return { status: "ok", records: last.records };
    }
    const result = current();
    if (version !== undefined && last && latestSnapshot(last) &&
        version === storage.version?.([documentName])) readVersion = version;
    return { status: result.status, records: result.records };
  }
  function attempt(
    change: Commit,
    revision: string,
    before: Snapshot,
    guess: boolean,
    previewDay: boolean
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
    // The compact decoder already measured the header without the days.
    // Avoid inspecting a multi-megabyte source string again during a tap.
    const small = before.checkpoint
      ? before.daySpan !== undefined && before.daySpan.headerLength < immediateHeaderLimit
      : before.history && before.history.positions.length < historyLimit &&
        (before.expected.text?.length ?? 0) < immediateHeaderLimit;
    if (previewDay && next.records.days.length >= 128 && change.records.days.length === 1 &&
        (!small || dayEdit(next.records.days)?.before !== before.records.days)) {
      // Never defer reselecting an owner or merging against a moving model.
      // Only the expensive encoding and conditional submission remain.
      return {
        status: "ok", revision, preview: next.records,
        submit: () => submit(next, revision, before)
      };
    }
    const sent = submit(next, revision, before);
    return guess && sent.status === "conflict" ? undefined : sent;
  }
  function submit(next: Prepared, revision: string, before: Snapshot): RecordReceipt {
    readVersion = undefined;
    const plan = planHistory(before, next);
    if (!plan) return publish(next, revision, before, encodeSnapshot(next, before));
    const text = encodeHistory(next, plan.history, encodeSnapshot);
    if (before.checkpoint && before.checkpoint.id === plan.history.id) {
      // The header through the digest contains ASCII metadata only. The
      // worker fills the digest after streaming, even if the tap arrived
      // before preparation finished. No more frames are needed to submit.
      const field = '"digest":"';
      const at = text.indexOf(field) + field.length;
      const save = before.checkpoint.commit(text, at);
      before.checkpoint = undefined;
      if (!save) return {status: "failed", revision: ""};
      let completed = false;
      const write: DocumentWrite = {
        failed: save.failed, conflict: save.conflict,
        done: () => {
          if (completed) return true;
          if (!save.done()) return false;
          completed = true;
          const digest = save.digest?.();
          if (digest && digest.length === 64 && (!valid || valid(next.document))) {
            const head = text.slice(0, at) + digest + text.slice(at + 64);
            plan.history.digest = digest;
            last = keep(head, valid, next.records, next.document, plan.history, storage);
            written = owned;
          } else last = undefined;
          return true;
        }
      };
      return {status: "ok", revision, write, preview: next.records};
    }
    if (plan.base === undefined) return publish(next, revision, before, text, plan.history);

    // First write after a large v1 import or compaction. An interruption
    // before the second write leaves the original document authoritative.
    const name = historyPrefix + plan.history.id;
    const stage = storage.writeIf(name, plan.base, { missing: true });
    if (!stage) return { status: "failed", revision: "" };
    let sent: RecordReceipt | undefined, abandoned = false, cleaned = false;
    function advance(): RecordReceipt | undefined {
      if (sent || abandoned) return sent;
      if (stage!.done()) sent = publish(next, revision, before, text, plan!.history);
      else if (stage!.failed() || stage!.conflict()) sent = { status: "failed", revision: "" };
      return sent;
    }
    const write: DocumentWrite = {
      done: () => {
        const result = advance();
        return result?.status === "ok" && (!result.write || result.write.done());
      },
      failed: () => {
        const result = advance();
        return result?.status === "failed" || result?.write?.failed() === true;
      },
      conflict: () => {
        const result = advance();
        const lost = result?.status === "conflict" || result?.write?.conflict() === true;
        if (lost && !cleaned) {
          cleaned = true;
          storage.remove(name);
        }
        return lost;
      }
    };
    return { status: "ok", revision, write, preview: next.records,
      handoff: () => {
        // No more polls on an owner change. If staging has not finished,
        // submit a self-contained write to the captured scope instead.
        if (advance() || abandoned) return;
        abandoned = true;
        publish(next, revision, before, encodeSnapshot(next, before));
        storage.removeIf(name, { text: plan.base });
      }
    };
  }
  function publish(next: Prepared, revision: string, before: Snapshot, text: string,
                   history?: History): RecordReceipt {
    readVersion = undefined;
    const retired = before.history?.id === history?.id ? undefined : before.history;
    // After conversion there is only one small document to replace. Its
    // atomic conditional write already provides the required durability.
    const write = retireAfter(storage, storage.writeIf(documentName, text, before.expected!), retired);
    if (write === undefined || write.failed()) {
      last = undefined;
      return { status: "failed", revision: "" };
    }
    if (write.conflict()) {
      last = undefined;
      return { status: "conflict", revision: "" };
    }
    if (valid === undefined || valid(next.document)) {
      last = keep(text, valid, next.records, next.document, history, storage);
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
  function commit(change: Commit, previewDay = false): RecordReceipt {
    if (!change.id || !change.base || !validate(change.records, "rows")) {
      return { status: "invalid", revision: "" };
    }
    const revision = sha256(encodeCommit(change));
    written = false;
    if (last !== undefined && (owned || latestSnapshot(last))) {
      const guessed = attempt(change, revision, last, true, previewDay);
      if (guessed !== undefined) {
        return guessed;
      }
    }
    return attempt(change, revision, current(), false, previewDay)!;
  }
  function commitResult(id: string, revision: string): RecordReceipt {
    const before = load(storage, valid, true, encodeSnapshot);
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
