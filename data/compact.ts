import { parseJson } from "ziran";
import { isObject } from "ziran/json/json";
import { compact_days } from "./compact-days.c";
import type { Document, Prepared } from "./document";
import { decodeRecords } from "./wire";

// Read the ordinary v1 document with its large days array taken out. Prove
// the exact location by reproducing the entire shell with a null sentinel.
// An occurrence in nested metadata or a string cannot pass this comparison.
export function compactSnapshot(text: string): Prepared | undefined {
  if (text.length < 65536) return undefined;
  const key = '\\"days\\":[';
  const at = text.indexOf(key);
  if (at < 0) return undefined;
  const start = at + key.length, end = text.indexOf("]", start);
  if (end - start < 32768) return undefined;
  const shell = parseJson(text.slice(0, start) + text.slice(end));
  if (!shell.ok || !isObject(shell.value) || shell.value.version !== 1 ||
      !isObject(shell.value.receipts) || typeof shell.value.records !== "string") return undefined;
  const decoded = decodeRecords(shell.value.records);
  if (!decoded.ok || decoded.records.days.length !== 0) return undefined;
  const expected = JSON.stringify({ ...shell.value,
    records: JSON.stringify({ ...decoded.records, days: null }) });
  if (expected !== text.slice(0, start - 1) + "null" + text.slice(end + 1)) return undefined;
  const days = compact_days(text.slice(start, end));
  if (!days) return undefined;
  decoded.records.days = days;
  // As with a paged write, retain the exact original bytes in expected.text.
  // A metadata-only change will materialize the full records string on demand.
  const document = shell.value as Document;
  document.records = undefined;
  return { document, records: decoded.records, daySpan: { start, end } };
}
