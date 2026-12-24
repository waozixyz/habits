import type { Prepared } from "./document";
import type { DayRecord } from "./records";
import { dayEdit } from "./merge";

// The v1 document stores records as a JSON string. Keep both representations
// of immutable rows so a check-in need not stringify and escape the history.
interface Fragment {
  text: string;
  escaped: string;
}

function fragment(text: string): Fragment {
  const quoted = JSON.stringify(text);
  return { text, escaped: quoted.slice(1, quoted.length - 1) };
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

function updatePages(
  previous: DayRecord[] | undefined,
  pages: Page[],
  days: DayRecord[]
) {
  if (previous === days) {
    return pages;
  }
  const edit = dayEdit(days);
  if (edit !== undefined && previous === edit.before && pages.length) {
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
  const result: Page[] = [];
  for (let start = 0; start < days.length; start += pageSize) {
    result.push(page(days, start, Math.min(pageSize, days.length - start)));
  }
  return result;
}

// One encoder per store. Only reuse data from the exact immutable predecessor,
// never a revision number, owner, date or guessed write outcome.
export function snapshotEncoder() {
  let previous: DayRecord[] | undefined,
    pages: Page[] = [];
  const fields: Record<string, Fragment> = {},
    values: Record<string, unknown> = {};
  return (next: Prepared): string => {
    const records = next.records,
      document = next.document;
    if (records.days.length < pageSize) {
      previous = undefined;
      pages = [];
      document.records = JSON.stringify(records);
      return JSON.stringify(document);
    }
    pages = updatePages(previous, pages, records.days);
    previous = records.days;
    // Only the escaped body is joined: nothing reads the plain records text
    // off a prepared document, so assembling it would copy the whole history
    // again on every check-in and keep its garbage alive for the collector.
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
