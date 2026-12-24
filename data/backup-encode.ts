import { backupBatch } from "./backup";
import type { Document } from "./document";
import { recordGroups } from "./merge";
import type { Records } from "./records";
import { outbox } from "./sync/state";

// Keep the v1 document format. Emit complete JSON values at field boundaries
// and join the large buffers just once. Records are a string inside the file.
function fields(value: Record<string, unknown>, omit: string): string {
  const other = { ...value };
  delete other[omit];
  const text = JSON.stringify(other);
  return text.slice(0, -1) + (text === "{}" ? "" : ",") + JSON.stringify(omit) + ":";
}

function chunk(rows: unknown[], at: number): string {
  return (
    (at === 0 ? "" : ",") +
    JSON.stringify(rows.slice(at, at + backupBatch)).slice(1, -1)
  );
}

export function backupEncoder(
  document: Document,
  records: Records,
  report?: (fraction: number) => void
) {
  const metadata = { ...records };
  for (const group of recordGroups) delete metadata[group];
  const header = JSON.stringify(metadata).slice(0, -1),
    recordParts = [header],
    quotedParts = [JSON.stringify(header).slice(1, -1)],
    pending = outbox(document),
    parts: string[] = [];
  const total = recordGroups.reduce((sum, name) => sum + (records[name] as unknown[]).length, 0)
    + (document.outbox ? pending.writes.length : 0);
  let serialized = 0;
  function advance(count: number) {
    serialized += count;
    report?.(serialized / Math.max(1, total));
  }
  let group = 0,
    row = 0,
    write = 0,
    ready = false,
    started = false;
  function append(text: string) {
    recordParts.push(text);
    quotedParts.push(JSON.stringify(text).slice(1, -1));
  }
  return () => {
    if (group < recordGroups.length) {
      const name = recordGroups[group],
        rows = records[name] as unknown[];
      if (!started) {
        append("," + JSON.stringify(name) + ":[");
        started = true;
      }
      if (row < rows.length) {
        append(chunk(rows, row));
        advance(Math.min(backupBatch, rows.length - row));
        row += backupBatch;
        return undefined;
      }
      append("]");
      group++;
      row = 0;
      started = false;
      return undefined;
    }
    if (!ready) {
      append("}");
      document.records = recordParts.join("");
      recordParts.length = 0;
      ready = true;
      return undefined;
    }
    if (parts.length === 0) {
      const metadata: Record<string, unknown> = { ...document };
      delete metadata.records;
      delete metadata.outbox;
      const header = JSON.stringify(metadata);
      parts.push(header.slice(0, -1), ',"records":"', quotedParts.join(""), '"');
      quotedParts.length = 0;
      if (document.outbox !== undefined)
        parts.push(',"outbox":', fields(pending, "writes"), "[");
      return undefined;
    }
    if (document.outbox !== undefined && write < pending.writes.length) {
      parts.push(chunk(pending.writes, write));
      advance(Math.min(backupBatch, pending.writes.length - write));
      write += backupBatch;
      return undefined;
    }
    parts.push(document.outbox === undefined ? "}" : "]}}");
    return parts.join("");
  };
}
