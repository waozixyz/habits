import { parseJson } from "ziran";
import { decodeHex } from "../../../../modules/bytes/hex";
import { copyObject, isObject } from "../../../../modules/json/json";
import { accountDocuments } from "../../../../modules/storage/accounts";
import type { AccountScope } from "../../../../modules/storage/accounts";
import type { DocumentStorage } from "../../../../modules/storage/documents";
import { createInbox } from "../../../../modules/sync/inbox";
import type { Page, RemoteWrite } from "../../../../modules/sync/inbox";
import {
  acknowledge,
  emptyOutbox,
  enqueue,
  validOutbox
} from "../../../../modules/sync/outbox";
import type { Outbox, Write } from "../../../../modules/sync/outbox";
import { byteLength } from "../../../../modules/text/utf8";
import { now } from "../../../../modules/time/time";
import { formatUtc } from "../../../../modules/time/utc";
import type { PhotoDownload } from "../../diary/attachments";
import {
  diaryCellId,
  diaryChunkPrefix,
  diaryCollection,
  diaryFileKey,
  writeDiaryDay
} from "../../diary/changes";
import {
  bindPhotoReader,
  legacyPhotoPrefix,
  mediaCollection,
  photoAvailable,
  photoCollection,
  photoHash
} from "../../diary/library";
import { diaryDay, diaryDays } from "../../diary/records";
import { emptyDetails } from "../../practice/sessions";
import type { AccountSyncStore } from "../data/account";
import type { Status } from "../data/endpoints";
import type { Exchange, Request } from "../data/sync/exchange";
import { validCursor } from "../data/sync/pages";
import type { Upload } from "../data/sync/uploads";
import type { LinkRead } from "./contracts";
import { diary, diarySource, linkedIcon } from "./rules";

export const diaryId = "inbe.diary";
const outboxFile = "pending-v1.json";

export function acceptsDiary(collection: string, id: unknown): boolean {
  if (typeof id !== "string") {
    return false;
  }
  if (collection === diaryCollection) {
    return diaryCellId(id);
  }
  if (collection === mediaCollection) {
    return (
      id.slice(0, legacyPhotoPrefix.length) === legacyPhotoPrefix &&
      photoHash(id.slice(legacyPhotoPrefix.length))
    );
  }
  return collection === photoCollection && photoHash(id);
}

interface Cell {
  row: RemoteWrite;
  value: string;
}

function cell(row: RemoteWrite): Cell | undefined {
  if (!acceptsDiary(row.collection, row.id)) {
    return undefined;
  }
  if (row.deleted_at !== 0 || row.collection === photoCollection) {
    return { row, value: row.document };
  }
  const parsed = parseJson(row.document);
  if (
    !parsed.ok ||
    !isObject(parsed.value) ||
    parsed.value.key !== row.id ||
    typeof parsed.value.value !== "string" ||
    !parsed.value.value ||
    byteLength(parsed.value.value) >= 65536
  ) {
    return undefined;
  }
  return { row, value: parsed.value.value };
}

function indexKey(collection: string, id: string): string {
  return "$" + collection + "\n" + id;
}

function pendingRow(write: Write): RemoteWrite | undefined {
  const parsed = parseJson(write.document);
  if (!parsed.ok || !isObject(parsed.value)) {
    return undefined;
  }
  const value = parsed.value;
  if (
    write.collection !== diaryCollection ||
    typeof value.document !== "string" ||
    typeof value.updated_at !== "number" ||
    Math.floor(value.updated_at) !== value.updated_at ||
    !(value.updated_at > 0 && value.updated_at <= 253402300799999)
  ) {
    return undefined;
  }
  const row: RemoteWrite = {
    collection: write.collection,
    id: write.id,
    updated_at: value.updated_at,
    deleted_at: 0,
    document: value.document
  };
  return cell(row) === undefined ? undefined : row;
}

// Diary day records can be several MiB and are already durable on the selected
// account node. Keep the read replica scoped to the active session and save
// only the not-yet-uploaded changes in the Diary namespace.
export function diaryAccount(
  storage: DocumentStorage,
  scope: AccountScope,
  privateKey: string
) {
  const scoped = accountDocuments(storage, scope);
  const secret = decodeHex(privateKey),
    photos = secret === undefined ? undefined : bindPhotoReader(scope.owner, secret);
  if (secret !== undefined) {
    for (let i = 0; i < secret.length; i++) {
      secret[i] = 0;
    }
  }
  let generation = 0,
    server = 0,
    released = false;
  let rows: Record<string, Cell> = {},
    files: Record<string, string> = {};
  let qualified: number[] = [];

  function loadPending(): Outbox | undefined {
    const loaded = scoped.read(outboxFile);
    if (!loaded.ok) {
      return undefined;
    }
    if (loaded.missing) {
      return emptyOutbox();
    }
    const parsed = parseJson(loaded.text);
    return parsed.ok && validOutbox(parsed.value) ? parsed.value : undefined;
  }

  function project(
    source: Record<string, Cell>,
    pending: Outbox
  ): Record<string, string> | undefined {
    const keys = Object.keys(source),
      documents: Record<string, string> = {};
    for (let i = 0; i < keys.length; i++) {
      const item = source[keys[i]];
      if (item.row.collection === diaryCollection && item.row.deleted_at === 0) {
        documents[item.row.id] = item.value;
      }
    }
    for (let i = 0; i < pending.writes.length; i++) {
      const write = pending.writes[i],
        row = pendingRow(write);
      const item = row === undefined ? undefined : cell(row);
      if (item === undefined) {
        return undefined;
      }
      documents[write.id] = item.value;
    }
    return documents;
  }

  function publish(documents: Record<string, string>, source: Record<string, Cell>) {
    qualified = diaryDays(documents, (hash) => {
      const entity = source[indexKey(photoCollection, hash)];
      const legacy = source[indexKey(mediaCollection, legacyPhotoPrefix + hash)];
      return photoAvailable(
        hash,
        entity === undefined ? undefined : entity.row,
        legacy === undefined || legacy.row.deleted_at !== 0 ? undefined : legacy.value
      );
    });
    files = documents;
    generation++;
  }

  function openRecord(value: Record<string, unknown>) {
    if (value.collection !== photoCollection) {
      return undefined;
    }
    const record = photos === undefined ? undefined : photos.open(value);
    return { ok: record !== undefined, record };
  }

  function read(): LinkRead {
    if (released || generation === 0) {
      return { status: "unavailable" };
    }
    return {
      status: "ok",
      data: {
        revision: "diary-" + generation,
        targets: [
          {
            source: diarySource,
            id: diaryId,
            activity: 0,
            mask: diary,
            icon: linkedIcon(diary),
            name: "",
            name_key: "habit_link_diary"
          }
        ],
        days: qualified.map((day) => ({
          source: diarySource,
          id: diaryId,
          activity: 0,
          local_date: day,
          started_at: 0,
          updated_at: 0,
          mood: 0,
          rounds: [],
          details: emptyDetails()
        }))
      }
    };
  }

  function day(date: number): { status: Status; document: string } {
    if (released || generation === 0) {
      return { status: "unavailable", document: "" };
    }
    const key = diaryFileKey(date);
    if (key === "") {
      return { status: "invalid", document: "" };
    }
    const value = diaryDay(files, date);
    if (value === undefined) {
      return { status: files[key] === undefined ? "missing" : "failed", document: "" };
    }
    return { status: "ok", document: value };
  }

  function photoDownload(
    destination: string,
    preview: boolean
  ): PhotoDownload | undefined {
    if (released || generation === 0 || photos === undefined) {
      return undefined;
    }
    return photos.download(destination, preview, {
      files,
      entity: (hash) => {
        const item = rows[indexKey(photoCollection, hash)];
        return item === undefined ? undefined : item.row;
      },
      legacy: (hash) => {
        const item = rows[indexKey(mediaCollection, legacyPhotoPrefix + hash)];
        return item === undefined || item.row.deleted_at !== 0 ? undefined : item.value;
      }
    });
  }

  function save(date: number, base: string, text: string): Status {
    const before = day(date);
    if (before.status !== "ok" && before.status !== "missing") {
      return before.status;
    }
    if (before.document !== base) {
      return "conflict";
    }
    const edits = writeDiaryDay(date, before.document, text);
    if (edits === undefined) {
      return "invalid";
    }
    if (edits.length === 0) {
      return "ok";
    }
    const pending = loadPending();
    if (pending === undefined) {
      return "failed";
    }
    const previous = rows[indexKey(diaryCollection, diaryFileKey(date))];
    let updated = Math.max(
      now(),
      previous === undefined ? 1 : Math.floor(previous.row.updated_at / 1000) + 1
    );
    for (let i = 0; i < pending.writes.length; i++) {
      const queued = pendingRow(pending.writes[i]);
      if (queued === undefined) {
        return "failed";
      }
      updated = Math.max(updated, Math.floor(queued.updated_at / 1000) + 1);
    }
    if (updated > 253402300799) {
      return "failed";
    }
    const writes: Write[] = [],
      updatedAt = formatUtc(updated * 1000);
    for (let i = 0; i < edits.length; i++) {
      const edit = edits[i];
      if (
        edit.key.slice(0, diaryChunkPrefix.length) !== diaryChunkPrefix ||
        files[edit.key] !== edit.value
      ) {
        writes.push({
          collection: diaryCollection,
          id: edit.key,
          document: JSON.stringify({
            updated_at: updated * 1000,
            document: JSON.stringify({
              key: edit.key,
              value: edit.value,
              updated_at: updatedAt
            })
          })
        });
      }
    }
    const next = enqueue(pending, writes);
    const documents = next === undefined ? undefined : project(rows, next);
    if (
      next === undefined ||
      documents === undefined ||
      !scoped.write(outboxFile, JSON.stringify(next))
    ) {
      return "failed";
    }
    publish(documents, rows);
    return "ok";
  }

  function uploads(limit: number): { status: Status; writes: Upload[] } {
    const pending = loadPending(),
      writes: Upload[] = [];
    if (pending === undefined) {
      return { status: "failed", writes };
    }
    for (let i = 0; i < pending.writes.length && i < limit; i++) {
      const write = pending.writes[i],
        row = pendingRow(write);
      if (row === undefined) {
        return { status: "failed", writes: [] };
      }
      writes.push({
        sequence: write.sequence,
        collection: row.collection,
        id: row.id,
        updated_at: row.updated_at,
        deleted_at: row.deleted_at,
        note_bytes: 0,
        document: row.document
      });
    }
    return { status: "ok", writes };
  }

  function startSync(upload = true): {
    status: Status;
    exchange: Exchange | undefined;
  } {
    const since = server,
      inbox = createInbox(since);
    const outgoing = uploads(upload && generation > 0 ? 16 : 0);
    if (released || inbox === undefined || outgoing.status !== "ok") {
      return { status: "failed", exchange: undefined };
    }
    const staged = inbox;
    let finished = false,
      first = true;
    function request(): Request {
      const progress = staged.progress();
      return {
        since,
        cursor: progress.cursor,
        complete: progress.complete,
        writes: first ? outgoing.writes : []
      };
    }
    function stage(cursor: string, page: Page): Status {
      if (
        finished ||
        released ||
        !validCursor(page.cursor, since) ||
        page.records.length > 16
      ) {
        return "invalid";
      }
      for (let i = 0; i < page.records.length; i++) {
        if (cell(page.records[i]) === undefined) {
          return "invalid";
        }
      }
      if (!staged.stage(cursor, page)) {
        return "invalid";
      }
      first = false;
      return "ok";
    }
    function finish(): Status {
      if (finished) {
        return "ok";
      }
      const progress = staged.progress();
      if (released || !progress.complete || server !== since) {
        return "conflict";
      }
      const pending = loadPending(),
        sent: number[] = [];
      if (pending === undefined) {
        return "failed";
      }
      const changes = staged.records(),
        updated = copyObject(rows) as Record<string, Cell>;
      let changed = generation === 0;
      for (let i = 0; i < changes.length; i++) {
        const row = changes[i],
          next = cell(row),
          key = indexKey(row.collection, row.id);
        const before = updated[key];
        if (next === undefined) {
          return "invalid";
        }
        if (
          before === undefined ||
          before.value !== next.value ||
          before.row.deleted_at !== row.deleted_at
        ) {
          changed = true;
        }
        updated[key] = next;
      }
      for (let i = 0; i < outgoing.writes.length; i++) {
        const uploaded = outgoing.writes[i],
          confirmed = updated[indexKey(uploaded.collection, uploaded.id)];
        if (
          confirmed === undefined ||
          (confirmed.row.document !== uploaded.document &&
            confirmed.row.updated_at < uploaded.updated_at)
        ) {
          return "failed";
        }
        sent.push(uploaded.sequence);
      }
      const remaining = acknowledge(pending, sent);
      if (remaining === undefined) {
        return "failed";
      }
      if (changed || remaining !== pending) {
        const documents = project(updated, remaining);
        if (
          documents === undefined ||
          (remaining !== pending &&
            !scoped.write(outboxFile, JSON.stringify(remaining)))
        ) {
          return "failed";
        }
        publish(documents, updated);
      }
      rows = updated;
      server = progress.version;
      finished = true;
      return "ok";
    }
    return { status: "ok", exchange: { request, stage, finish } };
  }

  function release() {
    released = true;
    if (photos !== undefined) {
      photos.release();
    }
    files = {};
    rows = {};
    qualified = [];
  }
  const store: AccountSyncStore = { startSync, uploads };
  return { store, openRecord, read, day, photoDownload, save, release };
}
