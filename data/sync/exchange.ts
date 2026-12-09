import { copyObject } from "../../../../../modules/json/json";
import { createInbox } from "../../../../../modules/sync/inbox";
import type { Page } from "../../../../../modules/sync/inbox";
import { acknowledge } from "../../../../../modules/sync/outbox";
import type {
  DocumentStorage,
  DocumentWrite
} from "../../../../../modules/storage/documents";
import { now, today } from "../../../../../modules/time/time";
import { load, documentName } from "../document";
import type { Status } from "../endpoints";
import { validAccountDocument, outbox, copies, serverVersion } from "./state";
import { preparePage } from "./pages";
import { selectUploads } from "./uploads";
import type { Upload } from "./uploads";
import { applyInbox } from "./apply";

export interface Request {
  since: number;
  cursor: string;
  complete: boolean;
  writes: Upload[];
}

export interface Exchange {
  request: () => Request;
  stage: (cursor: string, page: Page) => Status;
  finish: () => Status | "pending";
}

export function createExchange(
  storage: DocumentStorage,
  upload = true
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
      : selectUploads(outbox(before.document), copies(before.document), 3);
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
    const pending = acknowledge(outbox(current.document), sequences);
    if (pending === undefined) {
      return "failed";
    }
    const applied = applyInbox(
      current.records,
      pending,
      copies(current.document),
      inbox.records(),
      since === 0,
      now(),
      today()
    );
    if (applied === undefined) {
      return "failed";
    }
    const next = copyObject(current.document);
    next.records = JSON.stringify(applied.records);
    next.outbox = applied.outbox;
    next.syncCopies = applied.copies;
    next.serverVersion = progress.version;
    if (current.expected === undefined) {
      return "failed";
    }
    const write = storage.writeIf(documentName, JSON.stringify(next), current.expected);
    if (write === undefined) {
      return "failed";
    }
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
