import { print } from "ziran";
import { recordAAD, sealRecordV1, openRecordV1 } from "waozi/entity/record";
import { encodeUtf8, decodeUtf8 } from "ziran/text/utf8";
import type { RemoteWrite } from "ziran/sync/inbox";
import { vector } from "./collection-vector";
import { written220 } from "./collection-vectors-220";
import { collectionIndex, groups, schemas } from "../data/sync/collections";
import { applyInbox } from "../data/sync/apply";
import { encodeRow } from "../data/sync/encode";
import { timestamp } from "../data/sync/values";
import { rowId } from "../data/merge";
import { emptyRecords } from "../data/wire";

function bytes(text: string): number[] {
  const encoded = encodeUtf8(text);
  const result: number[] = [];
  for (let i = 0; i < encoded.length; i++) {
    result.push(encoded[i]);
  }
  return result;
}

// Every collection as Breeze 2.2.0 wrote it: the same envelope under the
// synthetic key, and read and written back by this version byte for byte.
function written(): void {
  const v = vector;
  const incoming: RemoteWrite[] = [];
  const missing: string[] = [];
  for (let i = 0; i < written220.length; i++) {
    const w = written220[i];
    const index = collectionIndex(w.collection);
    if (index < 0) throw new Error("2.2.0 collection " + w.collection);
    const metadata = { ...v.metadata, collection: w.collection, id: w.id, schema: schemas[index] };
    const sealed = sealRecordV1({ ...metadata, key_id: v.keyId }, v.key, v.nonce, bytes(w.document));
    if (w.envelope === "") {
      missing.push(JSON.stringify(sealed));
    } else if (sealed !== w.envelope) {
      throw new Error("2.2.0 envelope " + w.collection + " " + w.id);
    }
    const opened = openRecordV1(metadata, v.key, w.envelope === "" ? (sealed as string) : w.envelope);
    if (opened === undefined || decodeUtf8(opened.plaintext) !== w.document) {
      throw new Error("2.2.0 open " + w.collection + " " + w.id);
    }
    const document = JSON.parse(w.document);
    incoming.push({
      collection: w.collection,
      id: w.id,
      updated_at: timestamp(document.updated_at) * 1000,
      deleted_at: 0,
      document: w.document
    });
  }
  if (missing.length > 0) {
    print(missing.join("\n"));
    throw new Error("2.2.0 envelopes not fixed yet");
  }
  // A first download on a new device, the day after 2.2.0 wrote them.
  const applied = applyInbox(
    emptyRecords(""),
    { version: 1, next: 1, writes: [] },
    {},
    incoming,
    true,
    1798000000,
    20261223
  );
  if (applied === undefined) throw new Error("2.2.0 records rejected");
  const records = applied.records;
  for (let i = 0; i < written220.length; i++) {
    const w = written220[i];
    const index = collectionIndex(w.collection);
    const rows = records[groups[index]] as Record<string, unknown>[];
    let found: Record<string, unknown> | undefined;
    for (let j = 0; j < rows.length; j++) {
      if (rowId(rows[j], groups[index]) === w.id) found = rows[j];
    }
    const encoded = found === undefined ? undefined : encodeRow(found, index);
    if (encoded === undefined || JSON.stringify(encoded) !== w.document) {
      throw new Error(
        "2.2.0 " + w.collection + " " + w.id + " written back as " + JSON.stringify(encoded)
      );
    }
  }
}

export function main(): void {
  const v = vector;
  if (v.key.length !== 32 || v.nonce.length !== 24) throw new Error("fixture sizes");
  if (recordAAD(v.metadata) !== v.aad) throw new Error("exact AAD bytes");
  const wire = sealRecordV1({ ...v.metadata, key_id: v.keyId }, v.key, v.nonce, v.plaintext);
  if (wire !== v.envelope) throw new Error("fixed envelope bytes");
  const opened = openRecordV1(v.metadata, v.key, v.envelope);
  if (opened === undefined || JSON.stringify(opened.plaintext) !== JSON.stringify(v.plaintext)) {
    throw new Error("fixed vector open");
  }
  const changes = [
    { ...v.metadata, account_id: "b".repeat(64) },
    { ...v.metadata, app_id: "other" },
    { ...v.metadata, collection: v.metadata.collection + "-other" },
    { ...v.metadata, id: "other" },
    { ...v.metadata, schema: "other" }
  ];
  for (let i = 0; i < changes.length; i++) {
    if (openRecordV1(changes[i], v.key, v.envelope) !== undefined) throw new Error("changed AAD accepted");
    const changed = JSON.parse(v.envelope);
    changed.aad = changes[i];
    if (openRecordV1(changes[i], v.key, JSON.stringify(changed)) !== undefined) throw new Error("unauthenticated AAD accepted");
  }
  written();
  print("PASS fixed collection envelope and all AAD fields");
  print("PASS " + written220.length + " records of all seven collections as Breeze 2.2.0 wrote them");
}
