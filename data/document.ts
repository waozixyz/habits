import { parseJson } from "ziran";
import { copyObject, isObject } from "ziran/json/json";
import type { DocumentStorage, DocumentVersion } from "ziran/storage/documents";
import { decodeRecords, emptyRecords, validMerge } from "./wire";
import type { Records } from "./records";
import type { Status } from "./endpoints";

export const documentName = "habits-v1.json";

export interface Document {
  [key: string]: unknown;
  version: number;
  records: string;
  receipts: Record<string, unknown>;
}

export interface Prepared {
  document: Document;
  records: Records;
}

export interface Snapshot {
  status: Status;
  records: Records;
  document: Document;
  expected?: DocumentVersion;
}

let keptText = "",
  keptValid: ((document: Document) => boolean) | undefined,
  kept: Snapshot | undefined;

export function keep(
  text: string,
  valid: ((document: Document) => boolean) | undefined,
  records: Records,
  document: Document
) {
  keptText = text;
  keptValid = valid;
  kept = { status: "ok", records, document, expected: { text } };
}

// A sync exchange or a different account can replace the shared snapshot.
// Identity only decides whether to try writeIf, which still checks durable bytes.
export function latestSnapshot(snapshot: Snapshot): boolean {
  return kept !== undefined && kept.document === snapshot.document;
}

export function load(
  storage: DocumentStorage,
  valid?: (document: Document) => boolean
): Snapshot {
  const contents = storage.read(documentName),
    empty: Document = { version: 1, records: "", receipts: {} };
  if (
    kept !== undefined &&
    contents.ok &&
    !contents.missing &&
    keptValid === valid &&
    keptText === contents.text
  ) {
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
  const parsed = parseJson(contents.text);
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

export function prepareDocument(
  before: Document,
  records: Records,
  changes: Records,
  receiptId: string
): Prepared | undefined {
  if (!validMerge(records, changes)) {
    return undefined;
  }
  const next = copyObject(before) as Document;
  // The store encodes the records and outbox together just before writeIf.
  next.receipts = copyObject(before.receipts);
  next.receipts[receiptId] = records.revision;
  return { document: next, records };
}
