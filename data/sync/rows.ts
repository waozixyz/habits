import { parseJson } from "ziran";
import { copyObject } from "ziran/json/json";
import type { Outbox, Write } from "ziran/sync/outbox";
import type { RemoteWrite } from "ziran/sync/inbox";
import { dayEdit, indexRows, rowId } from "../merge";
import { validate } from "../wire";
import type { DayRecord, Records } from "../records";
import { collectionIndex, collections, copyKey, groups, schemas } from "./collections";
import { decodeRow } from "./decode";
import { number, text, timestamp } from "./values";
import { encodeQuestions, decodeQuestions } from "./choices";
import { encodeSchedules, decodeSchedules } from "./schedules";
import { validBorrowSetting } from "./settings";
import { hasParts, joinParts } from "./fields";
import { joinDay } from "./shares";

/** The state of a day that is in both: one of the two rows or a new one. */
export function bothDays(
  here: Record<string, unknown>,
  there: Record<string, unknown>
): Record<string, unknown> {
  const mine = here as DayRecord,
    theirs = there as DayRecord,
    both = joinDay(mine, theirs);
  if (both === mine || both === theirs) {
    return both;
  }
  if (sameDay(both, theirs)) {
    return there;
  }
  if (mine.updated_at > theirs.updated_at && sameDay(both, mine)) {
    return here;
  }
  both.updated_at = Math.max(mine.updated_at, theirs.updated_at) + 1;
  return both;
}

function sameDay(first: DayRecord, second: DayRecord): boolean {
  return (
    first.count === second.count &&
    first.completed === second.completed &&
    first.shares === second.shares
  );
}

/** The same for a habit, an entry or a reward. */
export function bothRows(
  here: Record<string, unknown>,
  there: Record<string, unknown>,
  index: number
): Record<string, unknown> | undefined {
  const later = (here.updated_at as number) > (there.updated_at as number);
  if (here.deleted_at !== 0) {
    return later ? here : there;
  }
  const result = joinParts(here, there, index);
  return result === undefined
    ? undefined
    : result.document === undefined
      ? result.own
        ? here
        : there
      : decodeRow(result.document, index, here);
}

// Sync visits the same snapshot twice (before and after habit ID repair).
// Only detach a collection from the snapshot when a row actually changes.
function writableRows(
  before: Records,
  records: Records,
  group: string
): Record<string, unknown>[] {
  const source = records[group] as Record<string, unknown>[];
  if (source !== before[group]) {
    return source;
  }
  const rows: Record<string, unknown>[] = [];
  for (let i = 0; i < source.length; i++) {
    rows.push(source[i]);
  }
  records[group] = rows;
  return rows;
}

export function applyRows(
  before: Records,
  outbox: Outbox,
  incoming: RemoteWrite[],
  habits: boolean,
  joined: Write[]
): Records | undefined {
  const records = copyObject(before) as Records,
    positions: Record<string, Record<string, number>> = {},
    pending: Record<string, boolean> = {};
  for (let i = 0; i < outbox.writes.length; i++) {
    pending[copyKey(outbox.writes[i].collection, outbox.writes[i].id)] = true;
  }
  for (let i = 0; i < incoming.length; i++) {
    const remote = incoming[i],
      index = collectionIndex(remote.collection);
    if (index < 0 || habits !== (index === 0 && remote.deleted_at === 0)) {
      continue;
    }
    const group = groups[index],
      rows = records[group] as Record<string, unknown>[];
    const edit =
      index === 1 && incoming.length === 1 ? dayEdit(records.days) : undefined;
    let at: number | undefined;
    if (edit !== undefined && rowId(edit.row, group) === remote.id) {
      at = edit.index;
    } else {
      if (positions[group] === undefined) {
        positions[group] = indexRows(rows, group);
      }
      at = positions[group]["$" + remote.id];
    }
    const previous = at === undefined ? {} : rows[at];
    if (remote.deleted_at > 0) {
      const updated = Math.floor(remote.updated_at / 1000);
      if (
        index !== 1 &&
        index !== 6 &&
        at !== undefined &&
        previous.deleted_at === 0 &&
        (previous.updated_at as number) <= updated
      ) {
        const row = copyObject(previous);
        row.deleted_at = remote.deleted_at;
        row.updated_at = updated;
        writableRows(before, records, group)[at] = row;
      }
      continue;
    }
    const wire = parseJson(remote.document).value as Record<string, unknown>;
    if (index === 5 && (number(wire.kind, 1) < 1 || number(wire.kind, 1) > 3)) {
      continue;
    }
    if (
      (index === 1 && number(wire.local_date, 0) <= 0) ||
      (index !== 0 &&
        index !== 4 &&
        index !== 5 &&
        index !== 6 &&
        text(wire.habit_id, "") === "") ||
      (index === 6 && !validBorrowSetting(wire))
    ) {
      continue;
    }
    let row = decodeRow(wire, index, previous);
    if (index === 6 && timestamp(wire.updated_at, NaN) !== row?.updated_at) {
      continue;
    }
    if (row === undefined || !validate(row, schemas[index])) {
      return undefined;
    }
    if (at !== undefined && (index === 1 || hasParts(index))) {
      // Keep what this device changed beside what the other one did, and send the
      // result where the other one doesn't have it yet.
      const waits = pending[copyKey(collections[index], remote.id)] === true;
      const both =
        index === 1 ? bothDays(previous, row) : bothRows(previous, row, index);
      if (both === undefined || !validate(both, schemas[index])) {
        return undefined;
      }
      if (both !== row) {
        if (both !== previous || !waits) {
          joined.push({
            collection: collections[index],
            id: remote.id,
            document: JSON.stringify(both)
          });
        }
        if (both === previous) {
          continue;
        }
        row = both;
      }
    } else if (
      at !== undefined &&
      ((row.updated_at as number) < (previous.updated_at as number) ||
        (row.updated_at === previous.updated_at &&
          (index === 3 || pending[copyKey(collections[index], remote.id)])))
    ) {
      continue;
    }
    if (at === undefined) {
      positions[group]["$" + remote.id] = rows.length;
      writableRows(before, records, group).push(row);
    } else if (index !== 1 || JSON.stringify(previous) !== JSON.stringify(row)) {
      writableRows(before, records, group)[at] = row;
    }
  }
  return records;
}
// First-download field repair and the earliest coin start date are independent
// of timestamp conflicts in the original account implementation.
export function habitFields(
  before: Records,
  incoming: Record<string, unknown>[],
  refill: boolean,
  today: number
): Records {
  if (!incoming.length) {
    return before;
  }
  const records = copyObject(before) as Records,
    rows = [],
    positions = indexRows(before.habits, "habits");
  for (let i = 0; i < before.habits.length; i++) {
    rows.push(before.habits[i]);
  }
  records.habits = rows;
  for (let i = 0; i < incoming.length; i++) {
    const wire = incoming[i],
      at = positions["$" + String(wire.id)];
    if (at === undefined) {
      continue;
    }
    const previous = rows[at],
      row = copyObject(previous) as Records["habits"][number],
      start = number(wire.coins_from, 0);
    if (start > 0 && (row.coins_from === 0 || start < row.coins_from)) {
      row.coins_from = start;
    }
    if (refill && row.deleted_at === 0 && number(wire.deleted_at, 0) === 0) {
      if (row.icon === 0) {
        row.icon = number(wire.icon, 0);
      }
      if (row.weekdays === 0) {
        row.weekdays = number(wire.weekdays, 0);
      }
      if (row.reminder_hour < 0) {
        row.reminder_hour = number(wire.reminder_hour, -1);
      }
      if (row.difficulty === 0) {
        row.difficulty = number(wire.difficulty, 0);
      }
      const schedule =
        typeof row.schedule_text === "string"
          ? row.schedule_text
          : encodeSchedules(row.schedules);
      const questions =
        typeof row.questions_text === "string"
          ? row.questions_text
          : encodeQuestions(row.questions);
      if (schedule === "") {
        row.schedule_text = text(wire.schedule, "");
        row.schedules = decodeSchedules(row.schedule_text as string);
      }
      if (questions === "") {
        row.questions_text = text(wire.questions, "");
        row.questions = decodeQuestions(row.questions_text as string);
      }
      if (!row.span && number(wire.span, 0) !== 0) {
        row.span = true;
        row.span_goal = {
          kind: number(wire.span_goal, 0),
          low: number(wire.span_low, 0),
          high: number(wire.span_high, 0)
        };
      }
    }
    rows[at] = row;
  }
  for (let i = 0; i < rows.length; i++) {
    if (rows[i].coins_from === 0) {
      const row = copyObject(rows[i]) as Records["habits"][number];
      row.coins_from = today;
      rows[i] = row;
    }
  }
  return records;
}
