import { copyObject } from "ziran/json/json";
import { enqueue } from "ziran/sync/outbox";
import type { Outbox, PendingWrite, Write } from "ziran/sync/outbox";
import type { Records, DayRecord, HabitRecord } from "../records";
import { collections, copyKey } from "./collections";
import { addDay, renameShares } from "./shares";
import { number } from "./values";
import type { QueuedWrite } from "./uploads";

function folded(name: string): string {
  let result = "";
  for (let i = 0; i < name.length; i++) {
    const c = name.charCodeAt(i);
    result += c >= 65 && c <= 90 ? String.fromCharCode(c + 32) : name.charAt(i);
  }
  return result;
}

function daySeparator(id: string): number {
  for (let i = id.length - 1; i >= 0; i--) {
    if (id.charAt(i) === ":") {
      return i;
    }
  }
  return -1;
}

export function remoteIds(
  records: Records,
  incoming: Record<string, unknown>[]
): Record<string, string> {
  if (incoming.length === 0) {
    return {};
  }
  const byName: Record<string, string> = {},
    incomingIds: Record<string, boolean> = {},
    mapping: Record<string, string> = {};
  for (let i = 0; i < incoming.length; i++) {
    const row = incoming[i];
    if (
      number(row.deleted_at, 0) > 0 ||
      typeof row.id !== "string" ||
      typeof row.name !== "string"
    ) {
      continue;
    }
    incomingIds["$" + row.id] = true;
    if (byName["$" + row.name] === undefined) {
      byName["$" + row.name] = row.id;
    }
  }
  for (let i = 0; i < records.habits.length; i++) {
    const row = records.habits[i],
      target = byName["$" + row.name];
    if (
      row.deleted_at === 0 &&
      target !== undefined &&
      target !== row.id &&
      !incomingIds["$" + row.id]
    ) {
      mapping["$" + row.id] = target;
    }
  }
  return mapping;
}

// Day-only sync events share the immutable habits array. Keep just its last
// reconciliation result, which mergeIds only reads.
let checkedHabits: HabitRecord[] | undefined;
let checkedIds: Record<string, string> = {};

export function duplicateIds(records: Records): Record<string, string> {
  if (records.habits === checkedHabits) {
    return checkedIds;
  }
  const keepers: Record<string, HabitRecord> = {},
    mapping: Record<string, string> = {};
  for (let i = 0; i < records.habits.length; i++) {
    const row = records.habits[i];
    if (row.deleted_at !== 0 || row.name === "") {
      continue;
    }
    const key = "$" + folded(row.name),
      previous = keepers[key];
    if (
      previous === undefined ||
      row.sort_order < previous.sort_order ||
      (row.sort_order === previous.sort_order && row.id < previous.id)
    ) {
      keepers[key] = row;
    }
  }
  for (let i = 0; i < records.habits.length; i++) {
    const row = records.habits[i],
      keeper = keepers["$" + folded(row.name)];
    if (
      row.deleted_at === 0 &&
      row.name !== "" &&
      keeper !== undefined &&
      row.id !== keeper.id
    ) {
      mapping["$" + row.id] = keeper.id;
    }
  }
  checkedHabits = records.habits;
  checkedIds = mapping;
  return mapping;
}
// Resolve a whole ID map in linear passes. There is no fixed habit-count limit.
export function mergeIds(
  before: Records,
  pending: Outbox,
  mapping: Record<string, string>,
  now: number
): { records: Records; outbox: Outbox } | undefined {
  if (!Object.keys(mapping).length) {
    return { records: before, outbox: pending };
  }
  const records = copyObject(before) as Records,
    days: DayRecord[] = [],
    positions: Record<string, number> = {};
  records.habits = [];
  records.entries = [];
  records.changes = [];
  for (let i = 0; i < before.habits.length; i++) {
    if (mapping["$" + before.habits[i].id] === undefined) {
      records.habits.push(before.habits[i]);
    }
  }
  for (let i = 0; i < before.days.length; i++) {
    const row = before.days[i];
    if (mapping["$" + row.habit_id] !== undefined) {
      continue;
    }
    positions["$" + row.habit_id + ":" + String(row.local_date)] = days.length;
    days.push(row);
  }
  const minutes: Record<string, { updated: number; id: string }> = {};
  for (let i = 0; i < before.days.length; i++) {
    const source = before.days[i],
      target = mapping["$" + source.habit_id];
    if (target === undefined) {
      continue;
    }
    const key = "$" + target + ":" + String(source.local_date),
      at = positions[key];
    const row = copyObject(at === undefined ? source : days[at]) as DayRecord;
    if (at === undefined) {
      row.habit_id = target;
      renameShares(row, source.habit_id);
      positions[key] = days.length;
      days.push(row);
      if (source.completed && source.completion_minute > 0) {
        minutes[key] = { updated: source.updated_at, id: source.habit_id };
      }
    } else {
      row.completed = row.completed || source.completed;
      addDay(row, source, source.habit_id);
      row.session_count = Math.max(row.session_count, source.session_count);
      row.updated_at = Math.max(row.updated_at, source.updated_at);
      days[at] = row;
    }
    const candidate = minutes[key];
    if (
      source.completed &&
      source.completion_minute > 0 &&
      (row.completion_minute === 0 ||
        (candidate !== undefined &&
          (source.updated_at > candidate.updated ||
            (source.updated_at === candidate.updated &&
              source.habit_id < candidate.id))))
    ) {
      row.completion_minute = source.completion_minute;
      minutes[key] = { updated: source.updated_at, id: source.habit_id };
    }
  }
  records.days = days;
  const edits: Write[] = [],
    referenced = ["entries", "changes"];
  for (let i = 0; i < referenced.length; i++) {
    const group = referenced[i],
      source = before[group] as Record<string, unknown>[],
      rows: Record<string, unknown>[] = [];
    for (let j = 0; j < source.length; j++) {
      const previous = source[j],
        target = mapping["$" + String(previous.habit_id)];
      if (target === undefined) {
        rows.push(previous);
      } else {
        const row = copyObject(previous);
        row.habit_id = target;
        row.updated_at = Math.max((previous.updated_at as number) + 1, now);
        rows.push(row);
        edits.push({
          collection: collections[i + 2],
          id: row.id as string,
          document: JSON.stringify(row)
        });
      }
    }
    records[group] = rows;
  }
  const seen: Record<string, boolean> = {},
    writes: PendingWrite[] = [];
  for (let i = 0; i < pending.writes.length; i++) {
    const row = pending.writes[i];
    const id =
      row.collection === collections[0]
        ? row.id
        : row.collection === collections[1]
          ? row.id.slice(0, daySeparator(row.id))
          : "";
    if (mapping["$" + id] === undefined) {
      seen[copyKey(row.collection, row.id)] = true;
    }
  }
  for (let i = 0; i < pending.writes.length; i++) {
    const row = pending.writes[i];
    const separator = daySeparator(row.id),
      oldId =
        row.collection === collections[0]
          ? row.id
          : row.collection === collections[1]
            ? row.id.slice(0, separator)
            : "";
    const target = mapping["$" + oldId];
    if (target === undefined) {
      writes.push(row);
    } else {
      const id =
          row.collection === collections[0] ? target : target + row.id.slice(separator),
        key = copyKey(row.collection, id);
      if (!seen[key]) {
        const renamed = copyObject(row as QueuedWrite) as QueuedWrite;
        renamed.id = id;
        writes.push(renamed);
        seen[key] = true;
      }
    }
  }
  const outbox = copyObject(pending) as Outbox;
  outbox.writes = writes;
  const queued = enqueue(outbox, edits);
  return queued === undefined ? undefined : { records, outbox: queued };
}
