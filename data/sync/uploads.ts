import { parseJson } from "ziran";
import { isObject } from "../../../../modules/json/json";
import { mergePatch } from "../../../../modules/json/patch";
import { byteLength } from "../../../../modules/text/utf8";
import type { PendingWrite } from "../../../../modules/sync/outbox";
import { rowId } from "../merge";
import { validate } from "../wire";
import { collectionIndex, groups, schemas, validId } from "./collections";
import { encodeRow } from "./encode";

export interface Upload {
  sequence:number;
  collection:string;
  id:string;
  updated_at:number;
  deleted_at:number;
  note_bytes:number;
  document:string;
}
function noteBytes(document:Record<string,unknown>): number | undefined {
  if (typeof document.answers !== "string") return undefined;
  const parsed = parseJson(document.answers);
  if (!parsed.ok || !Array.isArray(parsed.value)) return undefined;
  let bytes = 0;
  for (let i=0;i<parsed.value.length;i++) {
    const answer:unknown = parsed.value[i];
    if (isObject(answer) && answer.type === "text") {
      if (typeof answer.value !== "string") return undefined;
      bytes += byteLength(answer.value);
    }
  }
  return bytes;
}
// Convert a durable local snapshot to the original decrypted exchange record.
// Encryption, account credentials and HTTP belong to separate optional modules.
export function encodeUpload(write:PendingWrite, peerCopy:string): Upload | undefined {
  const index = collectionIndex(write.collection), parsed = parseJson(write.document);
  if (Math.floor(write.sequence) !== write.sequence || write.sequence < 1 || write.sequence > 9007199254740991 ||
      index < 0 || !validId(write.id) || !parsed.ok || !validate(parsed.value,schemas[index])) return undefined;
  const row = parsed.value as Record<string,unknown>, updated = row.updated_at as number;
  if (rowId(row,groups[index]) !== write.id || updated <= 0 || updated > 253402300799 ||
      (index !== 1 && (row.deleted_at as number) < 0)) return undefined;
  const upload:Upload = {sequence:write.sequence,collection:write.collection,id:write.id,updated_at:updated*1000,
    deleted_at:0,note_bytes:0,document:""};
  if (index !== 1 && (row.deleted_at as number) > 0) {
    upload.deleted_at = updated;
    return upload;
  }
  const encoded = encodeRow(row,index);
  if (encoded === undefined) return undefined;
  let document = encoded;
  if (peerCopy !== "") {
    const peer = parseJson(peerCopy);
    if (!peer.ok || !isObject(peer.value)) return undefined;
    document = mergePatch(peer.value,encoded) as Record<string,unknown>;
  }
  if (index === 2) {
    const bytes = noteBytes(document);
    if (bytes === undefined) return undefined;
    upload.note_bytes = bytes;
  }
  upload.document = JSON.stringify(document);
  if (byteLength(upload.document) > 131056) return undefined;
  return upload;
}
