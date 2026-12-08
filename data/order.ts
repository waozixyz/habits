import { copyObject } from "../../../../modules/json/json";
import { orderedIndices } from "../../../../modules/records/order";
import { recordGroups } from "./merge";
import type { Records } from "./records";

// Match the original SQL snapshot ordering, independently of arrival/page order.
export function orderRecords(before: Records): Records {
  const records = copyObject(before) as Records;
  for (let i = 0; i < recordGroups.length; i++) {
    const group = recordGroups[i],
      source = before[group] as Record<string, unknown>[],
      keys: string[] = [];
    for (let j = 0; j < source.length; j++) {
      const row = source[j];
      if (group === "days") {
        let date = String(row.local_date);
        while (date.length < 10) {
          date = "0" + date;
        }
        keys.push(String(row.habit_id) + "\0" + date);
      } else {
        keys.push(String(group === "settings" ? row.key : row.id));
      }
    }
    const indices = orderedIndices(keys),
      rows: Record<string, unknown>[] = [];
    for (let j = 0; j < indices.length; j++) {
      rows.push(source[indices[j]]);
    }
    records[group] = rows;
  }
  return records;
}
