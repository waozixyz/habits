import { insertDay } from "./indexed-days";
import { parseJson, randomId } from "ziran";
import { sha256 } from "ziran/crypto/sha256";
import { isObject } from "ziran/json/json";
import type { DocumentStorage, DocumentWrite } from "ziran/storage/documents";
import type { Prepared, Snapshot } from "./document";
import type { SnapshotEncoder } from "./snapshot";
import type { DayRecord } from "./records";
import { checkpointTotals, rememberRuns, type WeekTotals } from "./day-runs";
import { validScheduleDate } from "../habit/schedules";
import { escapedDays } from "./compact";
import { dayEdit } from "./merge";
import { decodeRecords, validate } from "./wire";

// Keep one immutable day array per generation. The ordinary document remains
// the only commit point. Its small set of edits uses final array positions so
// a guest's original order and a signed-in account's sorted order both survive.
interface Position { at: number; inserted: boolean }
export interface History {
  id: string;
  digest: string;
  count: number;
  positions: Position[];
}
export const historyLimit = 512;
export const historyThreshold = 2048;
export const historyPrefix = "habits-v1.json-days-";

// The same app also runs on providers with ordinary conditional writes.
// Keep the optional extension structural until every release SDK supplies it.
type CheckpointCommit = (text: string, digestByteOffset: number) =>
  (DocumentWrite & { digest?: () => string | undefined }) | undefined;
interface CheckpointRead {
  text: string;
  checkpoint?: (spec: {start: number; end: number; prefix: string; ending: string; suffix: string}) =>
    CheckpointCommit | undefined;
}

export interface DayCheckpoint {
  id: string;
  commit: CheckpointCommit;
}

// Only the validated compact decoder can identify a byte-for-byte reusable
// range. The host streams it into an unpublished generation while the list
// opens. Its commit function is bound to this exact file and account.
export function prepareCheckpoint(read: CheckpointRead, before: Prepared): DayCheckpoint | undefined {
  const span = before.daySpan;
  if (!span || !read.checkpoint || before.records.days.length < historyThreshold) return undefined;
  const id = sha256(randomId());
  const commit = read.checkpoint({start: span.start, end: span.end, prefix: '"[', ending: ']"', suffix: '-days-' + id});
  return commit ? {id, commit} : undefined;
}

function hex(value: unknown): value is string {
  if (typeof value !== "string" || value.length !== 64) return false;
  for (let i = 0; i < 64; i++) if (!"0123456789abcdef".includes(value[i])) return false;
  return true;
}

export function restoreHistory(storage: DocumentStorage, value: Record<string, unknown>) {
  const h = value.history, document = value.document;
  if (!isObject(h) || !hex(h.id) || !hex(h.digest) || !Array.isArray(h.positions) ||
      h.positions.length > historyLimit || !isObject(document) || document.version !== 1 ||
      !isObject(document.receipts) || typeof document.records !== "string") return undefined;
  const decoded = decodeRecords(document.records);
  if (!decoded.ok || decoded.records.days.length !== h.positions.length) return undefined;
  const file = storage.read(historyPrefix + h.id);
  if (!file.ok || file.missing || sha256(file.text) !== h.digest) return undefined;
  let days: DayRecord[] | undefined, starts: number[] = [];
  let summary: WeekTotals | undefined;
  if (file.text.startsWith('"[') && file.text.endsWith(']"')) {
    const parsed = escapedDays(file.text, '"[', file.text.length - 2);
    if (!parsed) return undefined;
    days = parsed.rows;
    starts = parsed.starts;
    if (starts.length) {
      const positions = h.positions;
      const inserted = decoded.records.days.filter((_, i) => {
        const pos = positions[i];
        return isObject(pos) && pos.inserted === true;
      });
      summary = checkpointTotals(days, starts, parsed, inserted);
    }
  } else {
    const parsed = parseJson(file.text);
    if (parsed.ok && Array.isArray(parsed.value) && parsed.value.every(row => validate(row, "day"))) {
      days = parsed.value as DayRecord[];
    }
  }
  if (!days || days.length !== h.count) return undefined;
  // Positions are sorted final offsets. Split the original runs around each
  // insertion, leaving the surrounding dates in their original order.
  const boundaries: number[] = [];
  let previous = -1, offset = 0, cursor = 0;
  function boundary(at: number) {
    if (!boundaries.length || boundaries[boundaries.length - 1] !== at) boundaries.push(at);
  }
  const changes = decoded.records.days;
  for (let i = 0; i < changes.length; i++) {
    const pos: unknown = h.positions[i];
    if (!isObject(pos) || typeof pos.at !== "number" || pos.at !== Math.floor(pos.at) ||
        pos.at <= previous || pos.at > days.length || typeof pos.inserted !== "boolean") return undefined;
    const at = pos.at, row = changes[i];
    previous = at;
    if (pos.inserted) {
      if (starts.length) {
        if (!validScheduleDate(row.local_date)) starts = [];
        else {
          while (cursor < starts.length && starts[cursor] + offset < at) boundary(starts[cursor++] + offset);
          boundary(at);
          if (at < days.length) boundary(at + 1);
          offset++;
        }
      }
      summary?.edits?.push({ row });
      insertDay(days, at, row);
    } else {
      const old = days[at];
      if (!old || old.habit_id !== row.habit_id || old.local_date !== row.local_date) return undefined;
      summary?.edits?.push({ row, previous: old });
      days[at] = row;
    }
  }
  if (starts.length) {
    while (cursor < starts.length) boundary(starts[cursor++] + offset);
    rememberRuns(days, boundaries, summary);
  }
  decoded.records.days = days;
  document.records = undefined;
  return { document, records: decoded.records, history: h as unknown as History };
}

export function encodeHistory(next: Prepared, history: History,
  encode?: SnapshotEncoder) {
  const days = history.positions.map(pos => next.records.days[pos.at]);
  if (encode) {
    return encode(next, undefined, { history, days });
  }
  const records = JSON.stringify({ ...next.records, days });
  next.document.records = undefined;
  return JSON.stringify({ version: 2, history, document: { ...next.document, records } });
}

export function planHistory(before: Snapshot, next: Prepared) {
  const days = next.records.days, edit = dayEdit(days);
  if (days === before.records.days && before.history) return { history: before.history, base: undefined };
  if (!edit || edit.before !== before.records.days || edit.before.length < historyThreshold) return undefined;
  let history = before.history, base: string | undefined;
  if (!history && before.checkpoint) {
    history = { id: before.checkpoint.id, digest: "0".repeat(64), count: edit.before.length, positions: [] };
  } else if (!history || history.positions.length >= historyLimit) {
    // The compact reader already proved these exact escaped bytes are the
    // entire days array. Noncanonical documents use normal JSON.
    const original = before.expected?.text;
    const span = before.daySpan;
    base = span && original ? '"[' + original.slice(span.start, span.end) + ']"' : JSON.stringify(edit.before);
    history = { id: sha256(randomId()), digest: sha256(base), count: edit.before.length, positions: [] };
  }
  const positions: Position[] = [];
  const inserted = edit.previous === undefined;
  let placed = false;
  for (const pos of history.positions) {
    if (!placed && edit.index <= pos.at) {
      positions.push({ at: edit.index, inserted: inserted || (pos.at === edit.index && pos.inserted) });
      placed = true;
      if (!inserted && pos.at === edit.index) continue;
    }
    positions.push(inserted && pos.at >= edit.index ? { at: pos.at + 1, inserted: pos.inserted } : pos);
  }
  if (!placed) positions.push({ at: edit.index, inserted });
  return { history: { ...history, positions }, base };
}

// Only the writer that successfully moved the commit point away from an
// immutable generation can retire it. A conflict leaves that generation live.
export function retireAfter(storage: DocumentStorage, write: DocumentWrite | undefined,
                            previous: History | undefined): DocumentWrite | undefined {
  if (!write || !previous) return write;
  let removed = false;
  return {
    done: () => {
      if (!write.done()) return false;
      if (!removed) {
        removed = true;
        storage.remove(historyPrefix + previous.id);
      }
      return true;
    },
    failed: write.failed,
    conflict: write.conflict
  };
}
