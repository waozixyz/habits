import { indexRows, recordGroups, rowId } from "../data/merge";
import type { Records } from "../data/records";
import { emptyRecords } from "../data/wire";

/** Rows of a backup that are missing here. An existing row always wins, so
    importing the same backup again changes nothing and adds no copies. */
export function breezeImportRows(
  current: Records,
  imported: Records
): Records | undefined {
  const result = emptyRecords(""),
    target = result as unknown as Record<string, unknown[]>,
    before = current as unknown as Record<string, unknown[]>,
    after = imported as unknown as Record<string, unknown[]>;
  result.initialized = true;
  let count = 0;
  for (let i = 0; i < recordGroups.length; i++) {
    const group = recordGroups[i],
      rows = after[group];
    if (rows.length === 0) {
      continue;
    }
    const present = indexRows(before[group], group);
    for (let j = 0; j < rows.length; j++) {
      if (
        present["$" + rowId(rows[j] as Record<string, unknown>, group)] === undefined
      ) {
        target[group].push(rows[j]);
        count++;
      }
    }
  }
  return count === 0 ? undefined : result;
}
