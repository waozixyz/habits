import { parseJson } from "ziran";
import { isObject } from "ziran/json/json";
import type { DayRecord } from "../records";

// What each device counted on a day, as {device: [count, time]}. The count of the
// day is the sum of these and a rest from before, or from an older app, which knows
// only the sum. Two devices that count at the same time therefore both keep theirs.
// It is a string, so that a merge patch replaces it as a whole.
type Shares = Record<string, [number, number]>;

/** Time of the last count that was set as a whole. Earlier shares are in it. */
const reset = "";

function readShares(value: unknown): Shares {
  const shares: Shares = {},
    parsed = typeof value === "string" ? parseJson(value).value : undefined;
  if (!isObject(parsed)) {
    return shares;
  }
  for (const device of Object.keys(parsed)) {
    const share: unknown = parsed[device];
    if (Array.isArray(share) && share.length === 2) {
      const amount: unknown = share[0],
        time: unknown = share[1];
      if (
        typeof amount === "number" &&
        Math.floor(amount) === amount &&
        Math.abs(amount) <= 2147483647 &&
        typeof time === "number" &&
        time >= 0
      ) {
        shares[device] = [amount, time];
      }
    }
  }
  return shares;
}

/** Always the same text for the same shares, on every device. */
function writeShares(shares: Shares): string | undefined {
  const devices = Object.keys(shares).sort(),
    ordered: Shares = {};
  for (const device of devices) {
    ordered[device] = shares[device];
  }
  return devices.length > 0 ? JSON.stringify(ordered) : undefined;
}

function sum(shares: Shares): number {
  let total = 0;
  for (const device of Object.keys(shares)) {
    total += shares[device][0];
  }
  return total;
}

export function sharesText(value: unknown): string | undefined {
  return writeShares(readShares(value));
}

/** Notes in ROW what this device just changed about PREVIOUS. */
export function noteShare(
  previous: DayRecord | undefined,
  row: DayRecord,
  counter: boolean,
  device: string
) {
  if (!counter) {
    if (row.shares !== undefined) {
      row.shares = JSON.stringify({ [reset]: [0, row.updated_at] });
    }
    return;
  }
  const change = row.count - (previous === undefined ? 0 : previous.count);
  if (change === 0) {
    return;
  }
  const shares = readShares(row.shares),
    own = shares[device];
  // One press counts one. More comes in when the count was below the sessions of
  // that day; other devices see those sessions too, so they are no share.
  shares[device] = [
    (own === undefined ? 0 : own[0]) + (change > 0 ? 1 : -1),
    row.updated_at
  ];
  row.shares = writeShares(shares);
}

function joined(first: Shares, second: Shares): Shares {
  const all: Shares = {};
  for (const shares of [first, second]) {
    for (const device of Object.keys(shares)) {
      const share = shares[device],
        other = all[device];
      if (
        other === undefined ||
        share[1] > other[1] ||
        (share[1] === other[1] && share[0] > other[0])
      ) {
        all[device] = share;
      }
    }
  }
  const last = all[reset];
  if (last !== undefined) {
    for (const device of Object.keys(all)) {
      if (device !== reset && all[device][1] <= last[1]) {
        delete all[device];
      }
    }
  }
  return all;
}

function total(rest: number, shares: Shares): number {
  return Math.max(0, Math.min(2147483646, rest + sum(shares)));
}

/** The day with the counts of both. Everything else is as in the later one. */
export function joinDay(here: DayRecord, there: DayRecord): DayRecord {
  const later = here.updated_at > there.updated_at ? here : there;
  if (here.shares === undefined && there.shares === undefined) {
    return later;
  }
  const shares = joined(readShares(here.shares), readShares(there.shares)),
    row: DayRecord = { ...later };
  row.count = total(later.count - sum(readShares(later.shares)), shares);
  row.shares = writeShares(shares);
  if (row.count > 0) {
    row.completed = true;
  } else if (later.count > 0) {
    row.completed = false;
  }
  if (!row.completed) {
    row.completion_minute = 0;
  } else if (row.completion_minute === 0) {
    row.completion_minute = (later === here ? there : here).completion_minute;
  }
  return row;
}

/** The shares of a habit that is joined with another keep the name of their habit. */
export function renameShares(row: DayRecord, habit: string) {
  const shares = readShares(row.shares),
    renamed: Shares = {};
  for (const device of Object.keys(shares)) {
    if (device !== reset) {
      renamed[habit + "/" + device] = shares[device];
    }
  }
  row.shares = writeShares(renamed);
}

/** Adds the counts of a day of another habit, which can happen more than once. */
export function addDay(row: DayRecord, source: DayRecord, habit: string) {
  const own = readShares(row.shares),
    rest = row.count - sum(own),
    other: DayRecord = { ...source };
  const otherRest = source.count - sum(readShares(source.shares));
  renameShares(other, habit);
  const shares = joined(own, readShares(other.shares));
  row.count = total(Math.max(rest, otherRest), shares);
  row.shares = writeShares(shares);
}
