import { parseJson } from "ziran";
import { validBytes } from "../../../../../modules/bytes/array";
import { encodeHex, decodeHex } from "../../../../../modules/bytes/hex";
import { seal, open } from "../../../../../modules/crypto/chacha20-poly1305";
import { hmacSha256 } from "../../../../../modules/crypto/hmac";
import { sha256 } from "../../../../../modules/crypto/sha256";
import { isObject } from "../../../../../modules/json/json";
import { encodeUtf8, decodeUtf8 } from "../../../../../modules/text/utf8";
import { formatUtc } from "../../../../../modules/time/utc";
import { parseRfc3339 } from "../../../../../modules/time/rfc3339";
import type { RemoteWrite } from "../../../../../modules/sync/inbox";
import { collectionIndex, validId } from "./collections";
import type { Upload } from "./uploads";
import { sessionCollection } from "../../../practice/sessions";
import { diaryCellId, diaryCollection } from "../../../diary/changes";

export type RecordScope = (collection: string, id: unknown) => boolean;
export type RecordOpener = (
  value: Record<string, unknown>
) => { ok: boolean; record: RemoteWrite | undefined } | undefined;

export const recordKeyId = "breathing-main-1";
const keyContext = "breathing-private-record-key-v1";

export interface EncryptedRecord {
  collection: string;
  id: string;
  key_id: string;
  updated_at: string;
  schema_version: number;
  deleted_at?: number;
  nonce?: string;
  ciphertext?: string;
  content_hash?: string;
  free_bytes?: number;
}

function integer(value: unknown): value is number {
  return (
    typeof value === "number" &&
    Math.floor(value) === value &&
    value >= 0 &&
    value <= 9007199254740991
  );
}

export function recordKey(accountSecret: number[]): number[] | undefined {
  return accountSecret.length === 2560
    ? hmacSha256(accountSecret, encodeUtf8(keyContext))
    : undefined;
}

function aad(collection: string, id: string): number[] {
  return encodeUtf8(collection + "\n" + id + "\n" + recordKeyId);
}

export function sealRecord(
  record: Upload,
  key: number[],
  nonce: number[]
): EncryptedRecord | undefined {
  const index = collectionIndex(record.collection);
  const diary = record.collection === diaryCollection && diaryCellId(record.id);
  if (
    (index < 0 && record.collection !== sessionCollection && !diary) ||
    !validId(record.id) ||
    !integer(record.updated_at) ||
    record.updated_at <= 0 ||
    record.updated_at > 253402300799999 ||
    !integer(record.deleted_at) ||
    key.length !== 32 ||
    nonce.length !== 12 ||
    !validBytes(key) ||
    !validBytes(nonce)
  ) {
    return undefined;
  }
  let stamp = formatUtc(record.updated_at);
  if (stamp.length === 20) {
    stamp = stamp.slice(0, 19) + ".000Z";
  }
  const result: EncryptedRecord = {
    collection: record.collection,
    id: record.id,
    key_id: recordKeyId,
    updated_at: stamp,
    schema_version: 1
  };
  if (record.deleted_at > 0) {
    if (
      record.document !== "" ||
      record.deleted_at !== Math.floor(record.updated_at / 1000)
    ) {
      return undefined;
    }
    result.deleted_at = record.deleted_at;
    return result;
  }
  const plain = encodeUtf8(record.document),
    parsed = parseJson(record.document);
  if (
    plain.length < 2 ||
    plain.length > 131056 ||
    record.document.charAt(0) !== "{" ||
    !parsed.ok ||
    !isObject(parsed.value)
  ) {
    return undefined;
  }
  const encrypted = seal(key, nonce, plain, aad(record.collection, record.id));
  if (encrypted === undefined) {
    return undefined;
  }
  result.nonce = encodeHex(nonce);
  result.ciphertext = encodeHex(encrypted);
  result.content_hash = sha256(record.document);
  if (index === 2) {
    if (!integer(record.note_bytes) || record.note_bytes > plain.length) {
      return undefined;
    }
    result.free_bytes =
      record.collection.length +
      record.id.length +
      recordKeyId.length +
      24 +
      encrypted.length * 2 +
      64 -
      record.note_bytes;
  }
  return result;
}

export function openRecord(
  key: number[],
  value: unknown,
  accepts?: RecordScope,
  opener?: RecordOpener
): { ok: boolean; record: RemoteWrite | undefined } {
  if (!isObject(value) || typeof value.collection !== "string") {
    return { ok: false, record: undefined };
  }
  if (
    accepts === undefined
      ? collectionIndex(value.collection) < 0
      : !accepts(value.collection, value.id)
  ) {
    return { ok: true, record: undefined };
  }
  if (opener !== undefined) {
    const opened = opener(value);
    if (opened !== undefined) {
      return opened;
    }
  }
  if (
    typeof value.id !== "string" ||
    !validId(value.id) ||
    value.key_id !== recordKeyId ||
    typeof value.updated_at !== "string" ||
    key.length !== 32 ||
    !validBytes(key)
  ) {
    return { ok: false, record: undefined };
  }
  const updated = parseRfc3339(value.updated_at),
    deleted = value.deleted_at === undefined ? 0 : value.deleted_at;
  if (!(updated > 0 && updated <= 253402300799999) || !integer(deleted)) {
    return { ok: false, record: undefined };
  }
  const record: RemoteWrite = {
    collection: value.collection,
    id: value.id,
    updated_at: updated,
    deleted_at: deleted,
    document: ""
  };
  if (deleted > 0) {
    return { ok: true, record };
  }
  if (
    typeof value.nonce !== "string" ||
    typeof value.ciphertext !== "string" ||
    value.ciphertext.length < 36 ||
    value.ciphertext.length > 262144
  ) {
    return { ok: false, record: undefined };
  }
  const nonce = decodeHex(value.nonce),
    ciphertext = decodeHex(value.ciphertext);
  if (nonce === undefined || nonce.length !== 12 || ciphertext === undefined) {
    return { ok: false, record: undefined };
  }
  const bytes = open(key, nonce, ciphertext, aad(record.collection, record.id));
  if (bytes === undefined) {
    return { ok: false, record: undefined };
  }
  const plain = decodeUtf8(bytes);
  if (plain === undefined || plain.charAt(0) !== "{") {
    return { ok: false, record: undefined };
  }
  const parsed = parseJson(plain);
  if (!parsed.ok || !isObject(parsed.value)) {
    return { ok: false, record: undefined };
  }
  if (
    typeof value.content_hash === "string" &&
    value.content_hash !== "" &&
    value.content_hash !== sha256(plain)
  ) {
    return { ok: false, record: undefined };
  }
  record.document = plain;
  return { ok: true, record };
}
