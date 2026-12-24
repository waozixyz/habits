import { encodeHistory, retireAfter } from "../history";
import type { Document } from "../document";
import { copyObject } from "ziran/json/json";
import { createInbox } from "ziran/sync/inbox";
import type { Page } from "ziran/sync/inbox";
import { acknowledge } from "ziran/sync/outbox";
import type { DocumentStorage, DocumentWrite } from "ziran/storage/documents";
import { now, today } from "ziran/time/time";
import { encodeDocument, keep, load, documentName } from "../document";
import type { Status } from "../endpoints";
import { validAccountDocument, outbox, copies, serverVersion } from "./state";
import { preparePage } from "./pages";
import { selectUploads, uploadLimits } from "./uploads";
import type { Exchange, Request, Upload } from "waozi/entity/inbe-sync";
import { applyInbox } from "./apply";

export function createExchange(
  storage: DocumentStorage,
  upload = true,
  limit = uploadLimits.records
): {
  status: Status;
  exchange: Exchange | undefined;
} {
  const before = load(storage, validAccountDocument);
  if (before.status !== "ok") {
    return { status: before.status, exchange: undefined };
  }
  const since = serverVersion(before.document),
    staging = createInbox(since);
  const outgoing =
    !upload || before.document.serverVersion === undefined
      ? []
      : selectUploads(
          outbox(before.document),
          copies(before.document),
          Math.min(limit, uploadLimits.records),
          uploadLimits.bytes
        );
  if (staging === undefined || outgoing === undefined) {
    return { status: "failed", exchange: undefined };
  }
  const inbox = staging,
    selected = outgoing;
  const sequences: number[] = [];
  for (let i = 0; i < selected.length; i++) {
    sequences.push(selected[i].sequence);
  }
  let first = true,
    finished = false;
  // The finished document write. It is accepted once and polled until the
  // server version is durable; only then does the exchange count as done.
  let pendingWrite: DocumentWrite | undefined;
  function request(): Request {
    const progress = inbox.progress(),
      writes: Upload[] = [];
    if (first && !finished) {
      for (let i = 0; i < selected.length; i++) {
        const row = selected[i];
        writes.push({
          sequence: row.sequence,
          collection: row.collection,
          id: row.id,
          updated_at: row.updated_at,
          deleted_at: row.deleted_at,
          note_bytes: row.note_bytes,
          document: row.document
        });
      }
    }
    return { since, cursor: progress.cursor, complete: progress.complete, writes };
  }
  function stage(cursor: string, page: Page): Status {
    if (finished) {
      return "invalid";
    }
    const prepared = preparePage(page, since);
    if (prepared === undefined || !inbox.stage(cursor, prepared)) {
      return "invalid";
    }
    first = false;
    return "ok";
  }
  function finish(): Status | "pending" {
    if (finished) {
      return "ok";
    }
    if (pendingWrite !== undefined) {
      if (pendingWrite.done()) {
        pendingWrite = undefined;
        finished = true;
        return "ok";
      }
      if (pendingWrite.failed()) {
        pendingWrite = undefined;
        return "failed";
      }
      if (pendingWrite.conflict()) {
        pendingWrite = undefined;
        return "conflict";
      }
      return "pending";
    }
    const progress = inbox.progress();
    if (!progress.complete) {
      return "invalid";
    }
    const current = load(storage, validAccountDocument);
    if (current.status !== "ok") {
      return current.status;
    }
    if (serverVersion(current.document) !== since) {
      return "conflict";
    }
    const queued = outbox(current.document);
    const pending = acknowledge(queued, sequences);
    if (pending === undefined) {
      return "failed";
    }
    const previousCopies = copies(current.document);
    const applied = applyInbox(
      current.records,
      pending,
      previousCopies,
      inbox.records(),
      since === 0,
      now(),
      today()
    );
    if (applied === undefined) {
      return "failed";
    }
    if (
      applied.records === current.records &&
      applied.copies === previousCopies &&
      applied.outbox === queued &&
      progress.version === current.document.serverVersion
    ) {
      finished = true;
      return "ok";
    }
    const next = copyObject(current.document) as Document;
    const history = applied.records.days === current.records.days ? current.history : undefined;
    if (!history && applied.records !== current.records) {
      next.records = JSON.stringify(applied.records);
    }
    next.outbox = applied.outbox;
    next.syncCopies = applied.copies;
    next.serverVersion = progress.version;
    if (current.expected === undefined) {
      return "failed";
    }
    const text = history ? encodeHistory({ document: next, records: applied.records }, history)
      : encodeDocument(next, applied.records);
    const write = retireAfter(storage, storage.writeIf(documentName, text, current.expected),
      history ? undefined : current.history);
    if (write === undefined) {
      return "failed";
    }
    // load still checks the exact stored bytes before reusing this snapshot,
    // including when an asynchronous write conflicts or fails.
    keep(text, validAccountDocument, applied.records, next, history, storage);
    if (write.done()) {
      finished = true;
      return "ok";
    }
    if (write.failed()) {
      return "failed";
    }
    if (write.conflict()) {
      return "conflict";
    }
    pendingWrite = write;
    return "pending";
  }
  return { status: "ok", exchange: { request, stage, finish } };
}
