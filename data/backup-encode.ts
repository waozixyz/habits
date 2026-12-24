import { backupBatch } from "./backup";
import type { Document } from "./document";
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

export function backupEncoder(document: Document, records: Records) {
  const days = [fields(records, "days") + "["],
    pending = outbox(document),
    parts: string[] = [];
  let day = 0,
    write = 0,
    ready = false;
  return () => {
    if (day < records.days.length) {
      days.push(chunk(records.days, day));
      day += backupBatch;
      return undefined;
    }
    if (!ready) {
      days.push("]}");
      document.records = days.join("");
      days.length = 0;
      ready = true;
      return undefined;
    }
    if (document.outbox === undefined) return JSON.stringify(document);
    if (parts.length === 0) {
      parts.push(fields(document, "outbox"), fields(pending, "writes"), "[");
      return undefined;
    }
    if (write < pending.writes.length) {
      parts.push(chunk(pending.writes, write));
      write += backupBatch;
      return undefined;
    }
    parts.push("]}}");
    return parts.join("");
  };
}
