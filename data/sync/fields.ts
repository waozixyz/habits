import { parseJson } from "ziran";
import { copyObject, isObject } from "ziran/json/json";
import { formatUtc } from "ziran/time/utc";
import { encodeRow } from "./encode";

// When each part of a record was last changed, as {"at": time of the record,
// "rest": time of all parts not named, part: time}. Two devices that change
// different parts at the same time both keep their change. An older app leaves "at"
// behind; then every part counts as changed with the record. It is a string, so that
// a merge patch replaces it as a whole.
type Times = Record<string, number>;

/** Fields that only make sense together. All others are parts of their own. */
const parts: Record<string, string> = {
  color_r: "color",
  color_g: "color",
  color_b: "color",
  counter_enabled: "counter",
  counter_target: "counter",
  span: "span",
  span_goal: "span",
  span_low: "span",
  span_high: "span",
  custom_coins: "coins",
  coin_halves: "coins",
  coins_from: "coins",
  habit_id: "time",
  local_date: "time",
  started_at: "time",
  ended_at: "time",
  start_minute: "time"
};

const ignored = ["id", "updated_at", "deleted_at", "times"];

/** Habits, entries and rewards. The others are never changed or change as a whole. */
export function hasParts(index: number): boolean {
  return index === 0 || index === 2 || index === 4;
}

function part(field: string): string {
  return parts[field] ?? field;
}

function readTimes(row: Record<string, unknown>): Times {
  const updated = row.updated_at as number,
    parsed = typeof row.times === "string" ? parseJson(row.times).value : undefined;
  if (!isObject(parsed) || parsed.at !== updated || typeof parsed.rest !== "number") {
    return { at: updated, rest: updated };
  }
  const times: Times = {};
  for (const name of Object.keys(parsed)) {
    const time: unknown = parsed[name];
    if (typeof time === "number") {
      times[name] = time;
    }
  }
  return times;
}

function timeOf(times: Times, name: string): number {
  return times[name] ?? times.rest;
}

/** The names of the parts that differ. */
function differing(
  first: Record<string, unknown>,
  second: Record<string, unknown>
): string[] {
  const names: string[] = [];
  for (const field of Object.keys(first).concat(Object.keys(second))) {
    if (
      !ignored.includes(field) &&
      !names.includes(part(field)) &&
      JSON.stringify(first[field]) !== JSON.stringify(second[field])
    ) {
      names.push(part(field));
    }
  }
  return names;
}

/** Notes in ROW which parts of PREVIOUS this device just changed. */
export function noteTimes(
  previous: Record<string, unknown> | undefined,
  row: Record<string, unknown>,
  index: number
) {
  const before = previous === undefined ? undefined : encodeRow(previous, index),
    after = encodeRow(row, index);
  if (previous === undefined || before === undefined || after === undefined) {
    delete row.times;
    return;
  }
  const times = readTimes(previous);
  for (const name of differing(before, after)) {
    times[name] = row.updated_at as number;
  }
  times.at = row.updated_at as number;
  row.times = JSON.stringify(times);
}

/** The document with the later state of each part, or undefined where one of the two
    records has them all; then OWN says which. */
export function joinParts(
  here: Record<string, unknown>,
  there: Record<string, unknown>,
  index: number
): { document?: Record<string, unknown>; own: boolean } | undefined {
  const mine = encodeRow(here, index),
    theirs = encodeRow(there, index);
  if (mine === undefined || theirs === undefined) {
    return undefined;
  }
  const hereTimes = readTimes(here),
    thereTimes = readTimes(there),
    hereLater = hereTimes.at > thereTimes.at,
    differ = differing(mine, theirs),
    kept: string[] = [];
  for (const name of differ) {
    const own = timeOf(hereTimes, name),
      other = timeOf(thereTimes, name);
    if (own > other || (own === other && hereLater)) {
      kept.push(name);
    }
  }
  if (kept.length === 0) {
    return { own: false };
  }
  if (kept.length === differ.length && hereLater) {
    return { own: true };
  }
  const document = copyObject(theirs);
  for (const field of Object.keys(mine).concat(Object.keys(theirs))) {
    if (!ignored.includes(field) && kept.includes(part(field))) {
      if (mine[field] === undefined) {
        delete document[field];
      } else {
        document[field] = mine[field];
      }
    }
  }
  const stamp = Math.max(hereTimes.at, thereTimes.at) + 1,
    times: Times = { at: stamp, rest: Math.min(hereTimes.rest, thereTimes.rest) };
  for (const field of Object.keys(mine).concat(Object.keys(theirs))) {
    const name = part(field);
    if (!ignored.includes(field)) {
      times[name] = Math.max(timeOf(hereTimes, name), timeOf(thereTimes, name));
    }
  }
  document.updated_at = formatUtc(stamp * 1000);
  document.times = JSON.stringify(times);
  return { document, own: false };
}
