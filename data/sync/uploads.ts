import { parseJson } from "ziran";
import { isObject } from "ziran/json/json";
import { mergePatch } from "ziran/json/patch";
import { byteLength } from "ziran/text/utf8";
import type { PendingWrite, Outbox } from "ziran/sync/outbox";
import { rowId } from "../merge";
import { validate } from "../wire";
import { validId } from "waozi/entity/inbe-cursor";
import type { Upload } from "waozi/entity/inbe-sync";
import { collectionIndex, copyKey, groups, schemas } from "./collections";
import { encodeRow } from "./encode";
import { text } from "./values";
import { validBorrowSetting } from "./settings";

export interface QueuedWrite extends PendingWrite {
  [field: string]: unknown;
  // Original pending rows can have no record timestamp. The queue timestamp
  // dates the exchange metadata while the record keeps its original bytes.
  queued_at?: number;
}

const largestDocument = 131056;

function noteBytes(document: Record<string, unknown>): number | undefined {
  if (typeof document.answers !== "string") {
    return undefined;
  }
  if (document.answers === "") {
    return 0;
  }
  const parsed = parseJson(document.answers);
  if (!parsed.ok) {
    return undefined;
  }
  if (parsed.value === null) {
    return 0;
  }
  if (!Array.isArray(parsed.value) && !isObject(parsed.value)) {
    return undefined;
  }
  const keys = Array.isArray(parsed.value) ? [] : Object.keys(parsed.value);
  let bytes = 0;
  const count = Array.isArray(parsed.value) ? parsed.value.length : keys.length;
  for (let i = 0; i < count; i++) {
    const answer: unknown = Array.isArray(parsed.value)
      ? parsed.value[i]
      : parsed.value[keys[i]];
    if (isObject(answer) && answer.type === "text") {
      bytes += byteLength(text(answer.value, ""));
    }
  }
  return bytes;
}
// Convert a durable local snapshot to the original decrypted exchange record.
// Encryption, account credentials and HTTP belong to separate optional modules.
export function encodeUpload(
  write: PendingWrite,
  peerCopy: string
): Upload | undefined {
  const index = collectionIndex(write.collection),
    parsed = parseJson(write.document);
  if (
    Math.floor(write.sequence) !== write.sequence ||
    write.sequence < 1 ||
    write.sequence > 9007199254740991 ||
    index < 0 ||
    !validId(write.id) ||
    !parsed.ok ||
    !validate(parsed.value, schemas[index])
  ) {
    return undefined;
  }
  const row = parsed.value as Record<string, unknown>,
    updated =
      row.updated_at === 0
        ? (write as QueuedWrite).queued_at
        : (row.updated_at as number);
  if (
    rowId(row, groups[index]) !== write.id ||
    typeof updated !== "number" ||
    Math.floor(updated) !== updated ||
    updated <= 0 ||
    updated > 253402300799 ||
    (index !== 1 && index !== 6 && (row.deleted_at as number) < 0) ||
    (index === 6 && !validBorrowSetting(row))
  ) {
    return undefined;
  }
  const upload: Upload = {
    sequence: write.sequence,
    collection: write.collection,
    id: write.id,
    updated_at: updated * 1000,
    deleted_at: 0,
    note_bytes: 0,
    document: ""
  };
  if (index !== 1 && index !== 6 && (row.deleted_at as number) > 0) {
    upload.deleted_at = updated;
    return upload;
  }
  const encoded = encodeRow(row, index);
  if (encoded === undefined) {
    return undefined;
  }
  let document = encoded;
  if (peerCopy !== "") {
    const peer = parseJson(peerCopy);
    if (!peer.ok || !isObject(peer.value)) {
      return undefined;
    }
    document = mergePatch(peer.value, encoded) as Record<string, unknown>;
  }
  if (index === 2) {
    const bytes = noteBytes(document);
    if (bytes === undefined) {
      return undefined;
    }
    upload.note_bytes = bytes;
  }
  upload.document = JSON.stringify(document);
  if (byteLength(upload.document) > largestDocument) {
    return undefined;
  }
  return upload;
}

/** So much goes into one request: 16 records, as many as Entity seals for one, and no
    more text than three of the largest ones have. */
export const uploadLimits = { records: 16, bytes: 3 * largestDocument };

/** The next records of the queue, at most LIMIT and about BYTES of them. */
export function selectUploads(
  pending: Outbox,
  copies: Record<string, string>,
  limit: number,
  bytes = Infinity
): Upload[] | undefined {
  const writes: Upload[] = [];
  let used = 0;
  for (let i = 0; i < pending.writes.length && i < limit; i++) {
    const write = pending.writes[i],
      copy = copies[copyKey(write.collection, write.id)];
    const encoded = encodeUpload(write, copy === undefined ? "" : copy);
    if (encoded === undefined) {
      return undefined;
    }
    used += byteLength(encoded.document);
    if (used > bytes && writes.length > 0) {
      break;
    }
    writes.push(encoded);
  }
  return writes;
}
