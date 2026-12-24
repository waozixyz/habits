import { monotonicMilliseconds } from "ziran/time/time";
import type { Prepared } from "./document";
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

function updatePages(days: DayRecord[]) {
  const edit = dayEdit(days);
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

// Cache the remaining fields per store.
export function snapshotEncoder() {
  const fields: Record<string, Fragment> = {},
    values: Record<string, unknown> = {};
  return (next: Prepared): string => {
    const records = next.records,
      document = next.document;
    if (records.days.length < pageSize) {
      prepareHistory(records.days);
      document.records = JSON.stringify(records);
      return JSON.stringify(document);
    }
    pages = updatePages(records.days);
    covered = records.days.length;
    previous = records.days;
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
      output: string[] = ["{"];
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
    output.push("}");
    return output.join("");
  };
}
