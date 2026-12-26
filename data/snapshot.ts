import { monotonicMilliseconds } from "ziran/time/time";
import type { Prepared, Snapshot } from "./document";
import type { History } from "./history";
import type { DayRecord } from "./records";
import { dayEdit } from "./merge";

// Keep escaped pages of immutable rows for the v1 JSON string.
interface Fragment {
  escaped: string;
}

function fragment(text: string): Fragment {
  const quoted = JSON.stringify(text);
  return { escaped: quoted.slice(1, quoted.length - 1) };
}

interface Page {
  count: number;
  data: Fragment;
}

const pageSize = 128;

function page(days: DayRecord[], start: number, count: number): Page {
  const array = JSON.stringify(days.slice(start, start + count));
  return { count, data: fragment(array.slice(1, array.length - 1)) };
}

// The visible list and the writer share a single immutable history. Prepare
// pages in short idle slices. An input never waits for another frame, and a
// changed owner, sync result or rolled-back edit cannot reuse unrelated pages.
let previous: DayRecord[] | undefined;
let pages: Page[] = [];
let covered = 0;

function buildPages(days: DayRecord[], deadline?: number): boolean {
  if (previous !== days) {
    previous = days;
    pages = [];
    covered = 0;
  }
  while (covered < days.length) {
    const count = Math.min(pageSize, days.length - covered);
    pages.push(page(days, covered, count));
    covered += count;
    if (deadline !== undefined && monotonicMilliseconds() >= deadline) break;
  }
  return covered < days.length;
}

export function prepareHistory(days: DayRecord[]): boolean {
  if (days.length < pageSize) {
    if (previous === undefined) return false;
    previous = undefined;
    pages = [];
    covered = 0;
    return false;
  }
  if (previous === days && covered === days.length) return false;
  return buildPages(days, monotonicMilliseconds() + 3);
}

// A validated v1 document already contains the unchanged days. Recover page
// boundaries from compact snapshots only. Every day is an object, so without
// whitespace every row boundary must be `},{`. An extra match (in a string
// or a nested array) invalidates the shortcut. Never trust offsets from disk.
function recoverPages(before: Snapshot) {
  const days = before.records.days;
  const plain = before.document.records;
  const text = plain ?? before.expected?.text;
  if (text === undefined || days.length < pageSize) return;
  // An envelope without a plain body was written here or matched exactly on
  // load. Otherwise use the validated inner JSON, independent of outer escaping.
  const empty = JSON.stringify({ ...before.records, days: [] });
  const shell = plain !== undefined
    ? empty : JSON.stringify({ ...before.document, records: empty });
  const key = plain !== undefined ? '"days":[' : '\\"days\\":[';
  const at = shell.indexOf(key);
  if (at < 0 || shell.indexOf(key, at + 1) >= 0) return;
  const start = at + key.length;
  if (!text.startsWith(shell.slice(0, start)) || !text.endsWith(shell.slice(start))) return;
  const end = text.length - shell.length + start;
  if (end <= start) return;
  const body = text.slice(start, end);
  // No hidden array close, nested array, or noncompact separator. An escaped
  // envelope represents whitespace with a backslash and its escape letter.
  const forbidden = plain !== undefined
    ? ["[", "]", " ", "\n", "\r", "\t"] : ["[", "]", " ", "\\n", "\\r", "\\t"];
  for (const ch of forbidden) if (body.indexOf(ch) >= 0) return;
  const restored: Page[] = [];
  let offset = 0, from = 0;
  for (let i = 1; i <= days.length; i++) {
    const boundary = body.indexOf("},{", offset);
    if ((boundary < 0) !== (i === days.length)) return;
    const to = boundary < 0 ? body.length : boundary + 1;
    if (i % pageSize === 0 || i === days.length) {
      const part = body.slice(from, to);
      restored.push({ count: (i - 1) % pageSize + 1,
        data: plain !== undefined ? fragment(part) : { escaped: part } });
      from = to + 1;
    }
    offset = to + 1;
  }
  pages = restored;
  previous = days;
  covered = days.length;
}

function updatePages(days: DayRecord[], before?: Snapshot) {
  const edit = dayEdit(days);
  if (edit !== undefined && before !== undefined && edit.before === before.records.days &&
      (previous !== edit.before || covered < edit.before.length / 2)) {
    recoverPages(before);
  }
  if (edit !== undefined && previous === edit.before && pages.length) {
    buildPages(edit.before);
    let start = 0;
    for (let i = 0; i < pages.length; i++) {
      const count = pages[i].count + (edit.previous === undefined ? 1 : 0);
      if (edit.index < start + count) {
        // Insertions only grow the affected page. Later page boundaries move
        // with their rows, including when a new day sorts before all of them.
        if (count > 2 * pageSize) {
          const result = pages.slice(0, i);
          result.push(page(days, start, pageSize));
          result.push(page(days, start + pageSize, count - pageSize));
          for (let j = i + 1; j < pages.length; j++) {
            result.push(pages[j]);
          }
          return result;
        }
        pages[i] = page(days, start, count);
        return pages;
      }
      start += pages[i].count;
    }
  }
  buildPages(days);
  return pages;
}

// Undefined writes the full set of pages. Null reproduces the compact
// reader's validation sentinel. Join the split document and its envelope in
// one pass so a check-in never copies the entire encoded habit list again.
interface HistoryDelta {
  history: History;
  days: DayRecord[];
}
export type SnapshotEncoder = (next: Prepared, before?: Snapshot, delta?: HistoryDelta | null) => string;

// Cache the remaining fields per store.
export function snapshotEncoder(): SnapshotEncoder {
  const fields: Record<string, Fragment> = {},
    values: Record<string, unknown> = {};
  return (next: Prepared, before?: Snapshot, delta?: HistoryDelta | null): string => {
    const records = next.records,
      document = next.document;
    if (delta === undefined && records.days.length < pageSize) {
      prepareHistory(records.days);
      document.records = JSON.stringify(records);
      return JSON.stringify(document);
    }
    // A split history writes only the changed days. Reuse the same immutable
    // fields without replacing the full pages needed by a later handoff.
    if (delta === undefined) {
      pages = updatePages(records.days, before);
      covered = records.days.length;
      previous = records.days;
    }
    // Preserve the key for the loop below, but release the old, stale body.
    document.records = undefined;
    const quoted: string[] = ['"{'];
    function add(part: Fragment) {
      quoted.push(part.escaped);
    }
    const keys = Object.keys(records);
    for (let i = 0; i < keys.length; i++) {
      const key = keys[i],
        value = records[key];
      if (value === undefined) {
        continue;
      }
      if (quoted.length > 1) {
        quoted.push(",");
      }
      if (key === "days") {
        if (delta !== undefined) {
          add(fragment('"days":' + JSON.stringify(delta === null ? null : delta.days)));
          continue;
        }
        add(fragment('"days":['));
        for (let j = 0; j < pages.length; j++) {
          if (j > 0) {
            quoted.push(",");
          }
          add(pages[j].data);
        }
        quoted.push("]");
      } else {
        const slot = "$" + key;
        if (values[slot] !== value) {
          fields[slot] = fragment(JSON.stringify(key) + ":" + JSON.stringify(value));
          values[slot] = value;
        }
        add(fields[slot]);
      }
    }
    quoted.push('}"');
    const names = Object.keys(document),
      output: string[] = delta
        ? ['{"version":2,"history":' + JSON.stringify(delta.history) + ',"document":{']
        : ["{"];
    for (let i = 0; i < names.length; i++) {
      const name = names[i];
      // The records body is always present through the quoted fragments, even
      // though a prepared document no longer materializes the plain text.
      if (name !== "records" && document[name] === undefined) {
        continue;
      }
      if (output.length > 1) {
        output.push(",");
      }
      output.push(JSON.stringify(name) + ":");
      if (name === "records") {
        for (let j = 0; j < quoted.length; j++) {
          output.push(quoted[j]);
        }
      } else {
        output.push(JSON.stringify(document[name]));
      }
    }
    output.push(delta ? "}}" : "}");
    return output.join("");
  };
}
