import { prepareCheckpoint, restoreHistory, type History, type DayCheckpoint } from "./history";
import type { SnapshotEncoder } from "./snapshot";
import { compactSnapshot } from "./compact";
import { parseJson } from "ziran";
import { isObject } from "ziran/json/json";
import type { DocumentStorage, DocumentVersion } from "ziran/storage/documents";
import { decodeRecords, emptyRecords, validMerge } from "./wire";
import type { Records } from "./records";
import type { Status } from "./endpoints";

export const documentName = "habits-v1.json";

export interface Document {
  [key: string]: unknown;
  version: number;
  // The paged encoder writes escaped records directly. Its cached envelope
  // has no plain body until a metadata-only write needs one.
  records?: string;
  receipts: Record<string, unknown>;
}

export interface Prepared {
  daySpan?: { start: number; end: number; headerLength: number };
  document: Document;
  records: Records;
}

export interface Snapshot extends Prepared {
  history?: History;
  checkpoint?: DayCheckpoint;
  storage?: DocumentStorage;
  status: Status;
  expected?: DocumentVersion;
}

let keptText = "",
  keptValid: ((document: Document) => boolean) | undefined,
  kept: Snapshot | undefined;

export function keep(
  text: string,
  valid: ((document: Document) => boolean) | undefined,
  records: Records,
  document: Document,
  history?: History,
  storage?: DocumentStorage
) {
  keptText = text;
  keptValid = valid;
  kept = { status: "ok", records, document, expected: { text }, history, storage };
  return kept;
}

// A sync exchange or a different account can replace the shared snapshot.
// Identity only decides whether to try writeIf, which still checks durable bytes.
export function latestSnapshot(snapshot: Snapshot): boolean {
  return kept !== undefined && kept.document === snapshot.document;
}

export function load(
  storage: DocumentStorage,
  valid?: (document: Document) => boolean,
  editable = false,
  encode?: SnapshotEncoder
): Snapshot {
  const contents = storage.read(documentName),
    empty: Document = { version: 1, records: "", receipts: {} };
  if (
    kept !== undefined &&
    contents.ok &&
    !contents.missing &&
    ((!kept.history && !kept.daySpan) || kept.storage === storage) &&
    keptValid === valid &&
    keptText === contents.text
  ) {
    if (editable && kept.daySpan && !kept.checkpoint) {
      kept.storage = storage;
      kept.checkpoint = prepareCheckpoint(contents, kept);
    }
    return kept;
  }
  if (!contents.ok) {
    return { status: "unavailable", records: emptyRecords(""), document: empty };
  }
  if (contents.missing) {
    return {
      status: "ok",
      records: emptyRecords("local-0"),
      document: empty,
      expected: { missing: true }
    };
  }
  const compact = compactSnapshot(contents.text, encode);
  if (compact && (!valid || valid(compact.document))) {
    const snapshot = keep(contents.text, valid, compact.records, compact.document);
    snapshot.daySpan = compact.daySpan;
    snapshot.storage = storage;
    if (editable) snapshot.checkpoint = prepareCheckpoint(contents, compact);
    return snapshot;
  }
  const parsed = parseJson(contents.text);
  if (parsed.ok && isObject(parsed.value) && parsed.value.version === 2) {
    const restored = restoreHistory(storage, parsed.value);
    if (restored && (!valid || valid(restored.document as Document))) {
      return keep(contents.text, valid, restored.records, restored.document as Document, restored.history, storage);
    }
    return { status: "failed", records: emptyRecords(""), document: empty };
  }
  if (
    !parsed.ok ||
    !isObject(parsed.value) ||
    parsed.value.version !== 1 ||
    !isObject(parsed.value.receipts) ||
    typeof parsed.value.records !== "string" ||
    (valid !== undefined && !valid(parsed.value as Document))
  ) {
    return { status: "failed", records: emptyRecords(""), document: empty };
  }
  const records = decodeRecords(parsed.value.records);
  if (!records.ok) {
    return {
      status: "failed",
      records: records.records,
      document: parsed.value as Document,
      expected: { text: contents.text }
    };
  }
  keep(contents.text, valid, records.records, parsed.value as Document);
  return kept!;
}

// Metadata updates must never reuse the body from before a paged edit.
export function encodeDocument(document: Document, records: Records): string {
  if (document.records === undefined) {
    document.records = JSON.stringify(records);
  }
  return JSON.stringify(document);
}

export function prepareDocument(
  before: Document,
  records: Records,
  changes: Records,
  receiptId: string
): Prepared | undefined {
  if (!validMerge(records, changes)) {
    return undefined;
  }
  // Only the receipt map changes for a commit. The records string is
  // immutable, so the document envelope and its other fields are shared with
  // the previous snapshot instead of being copied row by row.
  const next = { ...before } as Document;
  next.receipts = { ...before.receipts };
  next.receipts[receiptId] = records.revision;
  return { document: next, records };
}
