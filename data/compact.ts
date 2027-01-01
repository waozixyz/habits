import { parseJson } from "ziran";
import { isObject } from "ziran/json/json";
import { rememberRuns } from "./day-runs";
import { compact_days } from "./compact-days.c";
import type { Document, Prepared } from "./document";
import { decodeRecords, validate } from "./wire";
import type { SnapshotEncoder } from "./snapshot";
import type { DayRecord } from "./records";

// Extended day rows still have a reusable array when the framing is exact.
// Validate both JSON layers and every row before trusting its original bytes.
export function escapedDays(text: string, prefix: string, end: number) {
  const compact = compact_days(text, prefix, end - prefix.length);
  if (compact) return compact;
  const body = text.slice(prefix.length, end);
  const outer = parseJson('"[' + body + ']"');
  if (!outer.ok || typeof outer.value !== "string") return undefined;
  const rows = parseJson(outer.value);
  if (rows.ok && Array.isArray(rows.value) && rows.value.every(row => validate(row, "day"))) {
    return { rows: rows.value as DayRecord[], starts: [] as number[] };
  }
  return undefined;
}

// Read the ordinary v1 document with its large days array taken out. Prove
// the exact location by reproducing the entire shell with a null sentinel.
// An occurrence in nested metadata or a string cannot pass this comparison.
export function compactSnapshot(text: string, encode?: SnapshotEncoder): Prepared | undefined {
  if (text.length < 65536) return undefined;
  const key = '\\"days\\":[';
  const at = text.indexOf(key);
  if (at < 0) return undefined;
  const start = at + key.length, end = text.indexOf("]", start);
  if (end - start < 32768) return undefined;
  const prefix = text.slice(0, start);
  const shell = parseJson(prefix + text.slice(end));
  if (!shell.ok || !isObject(shell.value) || shell.value.version !== 1 ||
      !isObject(shell.value.receipts) || typeof shell.value.records !== "string") return undefined;
  const decoded = decodeRecords(shell.value.records);
  if (!decoded.ok || decoded.records.days.length !== 0) return undefined;
  // Validation already has to reproduce the shell byte for byte. Let the
  // writable store retain these fields for the first check-in as well.
  const document = shell.value as Document;
  const expected = encode
    ? encode({ document, records: decoded.records }, undefined, null)
    : JSON.stringify({ ...shell.value, records: JSON.stringify({ ...decoded.records, days: null }) });
  if (expected !== text.slice(0, start - 1) + "null" + text.slice(end + 1)) return undefined;
  const parsed = escapedDays(text, prefix, end);
  if (!parsed) return undefined;
  const days = parsed.rows;
  rememberRuns(days, parsed.starts, parsed);
  decoded.records.days = days;
  // As with a paged write, retain the exact original bytes in expected.text.
  // A metadata-only change will materialize the full records string on demand.
  document.records = undefined;
  return { document, records: decoded.records, daySpan: { start, end, headerLength: expected.length } };
}
