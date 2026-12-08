import { enqueue } from "../../../../modules/sync/outbox";
import type { Outbox, Write } from "../../../../modules/sync/outbox";
import { indexRows, rowId } from "./merge";
import { collections, groups } from "./sync/collections";
import type { Records } from "./records";

// Queue local v1 rows. Conversion to the original encrypted exchange format is
// a separate adapter; these payloads are never sent directly to a server.
export function queueChanges(
  before: Outbox,
  records: Records,
  changes: Records
): Outbox | undefined {
  const writes: Write[] = [];
  for (let i = 0; i < collections.length; i++) {
    const group = groups[i],
      patch = changes[group] as Record<string, unknown>[],
      rows = records[group] as Record<string, unknown>[];
    if (!patch.length) {
      continue;
    }
    const positions = indexRows(rows, group);
    for (let j = 0; j < patch.length; j++) {
      const id = rowId(patch[j], group),
        at = positions["$" + id];
      if (at === undefined) {
        return undefined;
      }
      writes.push({
        collection: collections[i],
        id,
        document: JSON.stringify(rows[at])
      });
    }
  }
  // Original account synchronization keeps all Habits settings on this device.
  return enqueue(before, writes);
}
