import { parseJson } from "ziran";
import { copyObject, isObject } from "../../../../modules/json/json";
import { orderedIndices } from "../../../../modules/records/order";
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
import type { Outbox } from "../../../../modules/sync/outbox";
import { now } from "../../../../modules/time/time";
import {
  activities,
  readSession,
  replaceRounds,
  sessionCollection,
  validRounds
} from "../../practice/sessions";
import type { AccountSyncStore } from "../data/account";
import type { Status } from "../data/endpoints";
import type { LinkDay, LinkEdit, LinkTarget } from "../data/records";
import { validId } from "../data/sync/collections";
import type { Exchange, Request } from "../data/sync/exchange";
import { validCursor } from "../data/sync/pages";
import type { Upload } from "../data/sync/uploads";
import type { LinkRead, LinkReceipt } from "./contracts";
import { linkedIcon, practiceSource } from "./rules";

const document = "practice-sessions-v1.json";

interface Snapshot {
  [field: string]: unknown;
  server: number;
  revision: number;
  rows: Record<string, RemoteWrite>;
  outbox: Outbox;
}

export function acceptsPractice(collection: string): boolean {
  return collection === sessionCollection;
}

function integer(value: unknown): value is number {
  return (
    typeof value === "number" &&
    Math.floor(value) === value &&
    value >= 0 &&
    value <= 9007199254740991
  );
}

function validRow(value: unknown): value is RemoteWrite {
  return (
    isObject(value) &&
    value.collection === sessionCollection &&
    typeof value.id === "string" &&
    validId(value.id) &&
    integer(value.updated_at) &&
    value.updated_at > 0 &&
    value.updated_at <= 253402300799999 &&
    integer(value.deleted_at) &&
    typeof value.document === "string" &&
    (value.deleted_at === 0 ? value.document !== "" : value.document === "")
  );
}

function validSnapshot(value: unknown): value is Snapshot {
  if (
    !isObject(value) ||
    !integer(value.server) ||
    !integer(value.revision) ||
    !isObject(value.rows) ||
    !validOutbox(value.outbox)
  ) {
    return false;
  }
  const keys = Object.keys(value.rows);
  for (let i = 0; i < keys.length; i++) {
    const row = value.rows[keys[i]];
    if (!validRow(row) || keys[i] !== "$" + row.id) {
      return false;
    }
  }
  return true;
}

function targets(): LinkTarget[] {
  const list = activities(),
    result: LinkTarget[] = [];
  for (let i = 0; i < list.length; i++) {
    const activity = list[i],
      mask = 1 << activity.activity;
    result.push({
      source: practiceSource,
      id: activity.key,
      activity: activity.activity,
      mask,
      name: "",
      name_key: activity.key,
      icon: linkedIcon(mask)
    });
  }
  return result;
}

function days(rows: Record<string, RemoteWrite>): LinkDay[] | undefined {
  const keys = Object.keys(rows),
    dates: string[] = [],
    result: LinkDay[] = [];
  for (let i = 0; i < keys.length; i++) {
    const row = rows[keys[i]];
    if (row.deleted_at !== 0) {
      continue;
    }
    const session = readSession(row.id, row.document);
    if (session === undefined) {
      return undefined;
    }
    if (session.rounds.length === 0) {
      continue;
    }
    dates.push(String(1000000000000 - session.started_at) + "\0" + row.id);
    result.push({
      source: practiceSource,
      id: session.id,
      activity: session.activity,
      local_date: session.local_date,
      started_at: session.started_at,
      updated_at: session.updated_at,
      mood: session.mood,
      rounds: session.rounds,
      details: session.details
    });
  }
  const order = orderedIndices(dates),
    sorted: LinkDay[] = [];
  for (let i = 0; i < order.length; i++) {
    sorted.push(result[order[i]]);
  }
  return sorted;
}

function revision(snapshot: Snapshot): string {
  return "practice-" + snapshot.revision;
}

// Linked sessions keep their own replica and outbox. The Habits document and
// its cursor can advance independently, including on an upgraded installation.
export function practiceAccount(storage: DocumentStorage, scope: AccountScope) {
  const scoped = accountDocuments(storage, scope);
  function load(): Snapshot | undefined {
    const saved = scoped.read(document);
    if (!saved.ok) {
      return undefined;
    }
    if (saved.missing) {
      return { server: 0, revision: 0, rows: {}, outbox: emptyOutbox() };
    }
    const parsed = parseJson(saved.text);
    return parsed.ok && validSnapshot(parsed.value) ? parsed.value : undefined;
  }

  function save(snapshot: Snapshot): boolean {
    return (
      integer(snapshot.revision) && scoped.write(document, JSON.stringify(snapshot))
    );
  }

  function read(): LinkRead {
    const before = load();
    if (before === undefined) {
      return { status: "failed" };
    }
    if (before.revision === 0) {
      return { status: "unavailable" };
    }
    const sessions = days(before.rows);
    return sessions === undefined
      ? { status: "failed" }
      : {
          status: "ok",
          data: { revision: revision(before), targets: targets(), days: sessions }
        };
  }

  function edit(change: LinkEdit): LinkReceipt {
    const before = load();
    if (before === undefined) {
      return { status: "failed", revision: "" };
    }
    const base = revision(before);
    if (before.revision === 0) {
      return { status: "unavailable", revision: "" };
    }
    if (change.base !== base) {
      return { status: "conflict", revision: base };
    }
    if (
      !validId(change.session_id) ||
      (!change.deleted && !validRounds(change.rounds))
    ) {
      return { status: "invalid", revision: base };
    }
    const key = "$" + change.session_id,
      row = before.rows[key];
    if (row === undefined || row.deleted_at !== 0) {
      return { status: "missing", revision: base };
    }
    const session = readSession(row.id, row.document);
    if (session === undefined || session.rounds.length === 0) {
      return { status: "missing", revision: base };
    }
    const stamp = Math.max(
      now(),
      Math.floor(row.updated_at / 1000) + 1,
      session.updated_at + 1
    );
    const text = change.deleted
      ? ""
      : replaceRounds(row.id, row.document, change.rounds, stamp);
    if (text === undefined || stamp > 253402300799) {
      return { status: "failed", revision: base };
    }
    const updated = {
      collection: row.collection,
      id: row.id,
      document: text,
      updated_at: stamp * 1000,
      deleted_at: change.deleted ? stamp : 0
    };
    const pending = enqueue(before.outbox, [
      {
        collection: row.collection,
        id: row.id,
        document: JSON.stringify(updated)
      }
    ]);
    if (pending === undefined) {
      return { status: "failed", revision: base };
    }
    before.rows[key] = updated;
    before.outbox = pending;
    before.revision++;
    return save(before)
      ? { status: "ok", revision: revision(before) }
      : { status: "failed", revision: base };
  }

  function select(snapshot: Snapshot, limit: number): Upload[] | undefined {
    const writes: Upload[] = [];
    for (let i = 0; i < snapshot.outbox.writes.length && i < limit; i++) {
      const pending = snapshot.outbox.writes[i],
        parsed = parseJson(pending.document);
      if (
        !parsed.ok ||
        !validRow(parsed.value) ||
        parsed.value.id !== pending.id ||
        pending.collection !== sessionCollection
      ) {
        return undefined;
      }
      const row = parsed.value;
      writes.push({
        sequence: pending.sequence,
        collection: row.collection,
        id: row.id,
        document: row.document,
        updated_at: row.updated_at,
        deleted_at: row.deleted_at,
        note_bytes: 0
      });
    }
    return writes;
  }

  function uploads(limit: number): { status: Status; writes: Upload[] } {
    const before = load(),
      pending = before === undefined ? undefined : select(before, limit);
    return pending === undefined
      ? { status: "failed", writes: [] }
      : { status: "ok", writes: pending };
  }

  function startSync(upload = true): {
    status: Status;
    exchange: Exchange | undefined;
  } {
    const before = load();
    if (before === undefined) {
      return { status: "failed", exchange: undefined };
    }
    const since = before.server,
      staging = createInbox(since);
    const selected = upload && before.revision !== 0 ? select(before, 3) : [];
    if (staging === undefined || selected === undefined) {
      return { status: "failed", exchange: undefined };
    }
    const inbox = staging,
      outgoing = selected;
    let first = true,
      finished = false;
    function request(): Request {
      const progress = inbox.progress();
      return {
        since,
        cursor: progress.cursor,
        complete: progress.complete,
        writes: first ? outgoing : []
      };
    }
    function stage(cursor: string, page: Page): Status {
      if (finished || !validCursor(page.cursor, since) || page.records.length > 16) {
        return "invalid";
      }
      for (let i = 0; i < page.records.length; i++) {
        const row = page.records[i];
        if (
          !validRow(row) ||
          (row.deleted_at === 0 && readSession(row.id, row.document) === undefined)
        ) {
          return "invalid";
        }
      }
      if (!inbox.stage(cursor, page)) {
        return "invalid";
      }
      first = false;
      return "ok";
    }
    function finish(): Status {
      const progress = inbox.progress();
      if (finished) {
        return "ok";
      }
      if (!progress.complete) {
        return "invalid";
      }
      const current = load();
      if (current === undefined) {
        return "failed";
      }
      if (current.server !== since) {
        return "conflict";
      }
      const sent: number[] = [];
      for (let i = 0; i < outgoing.length; i++) {
        sent.push(outgoing[i].sequence);
      }
      const remaining = acknowledge(current.outbox, sent);
      if (remaining === undefined) {
        return "failed";
      }
      const queued: Record<string, number> = {};
      for (let i = 0; i < remaining.writes.length; i++) {
        const write = remaining.writes[i];
        queued["$" + write.id] = write.sequence;
      }
      const changes = inbox.records(),
        superseded: number[] = [];
      const rows = copyObject(current.rows) as Record<string, RemoteWrite>;
      let changed = current.revision === 0;
      for (let i = 0; i < changes.length; i++) {
        const row = changes[i],
          key = "$" + row.id,
          previous = rows[key];
        const sequence = queued[key];
        if (
          previous !== undefined &&
          (row.updated_at < previous.updated_at ||
            (row.updated_at === previous.updated_at && sequence !== undefined))
        ) {
          continue;
        }
        if (sequence !== undefined) {
          superseded.push(sequence);
        }
        if (
          previous === undefined ||
          JSON.stringify(previous) !== JSON.stringify(row)
        ) {
          rows[key] = row;
          changed = true;
        }
      }
      const pending = acknowledge(remaining, superseded);
      if (pending === undefined) {
        return "failed";
      }
      if (
        (changed ||
          pending !== current.outbox ||
          current.server !== progress.version) &&
        !save({
          server: progress.version,
          revision: current.revision + (changed ? 1 : 0),
          rows,
          outbox: pending
        })
      ) {
        return "failed";
      }
      finished = true;
      return "ok";
    }
    return { status: "ok", exchange: { request, stage, finish } };
  }
  const store: AccountSyncStore = { uploads, startSync };
  return { read, edit, store };
}
