import { print } from "ziran";
import { recordAAD, sealRecordV1, openRecordV1 } from "waozi/entity/record";
import { vector } from "./collection-vector";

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
  print("PASS fixed collection envelope and all AAD fields");
}
