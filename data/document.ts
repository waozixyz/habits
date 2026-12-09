import { parseJson } from "ziran";
import { copyObject, isObject } from "../../../../modules/json/json";
import type {
  DocumentStorage,
  DocumentVersion
} from "../../../../modules/storage/documents";
import { decodeRecords, emptyRecords, validate } from "./wire";
import type { Records } from "./records";
import type { Status } from "./endpoints";

export const documentName = "habits-v1.json";

export interface Document {
  [key: string]: unknown;
  version: number;
  records: string;
  receipts: Record<string, unknown>;
}

export interface Snapshot {
  status: Status;
  records: Records;
  document: Document;
  expected?: DocumentVersion;
}

export function load(
  storage: DocumentStorage,
  valid?: (document: Document) => boolean
): Snapshot {
  const contents = storage.read(documentName),
    empty: Document = { version: 1, records: "", receipts: {} };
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
  return {
    status: records.ok ? "ok" : "failed",
    records: records.records,
    document: parsed.value as Document,
    expected: { text: contents.text }
  };
}

export function prepareDocument(
  before: Document,
  records: Records,
  receiptId: string
): Document | undefined {
  if (!validate(records, "records")) {
    return undefined;
  }
  const next = copyObject(before) as Document;
  next.records = JSON.stringify(records);
  next.receipts = copyObject(before.receipts);
  next.receipts[receiptId] = records.revision;
  return next;
}
