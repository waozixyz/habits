import { parseJson } from "ziran";
import { isObject } from "../../../../../modules/json/json";
import { byteLength } from "../../../../../modules/text/utf8";
import type { Page, RemoteWrite } from "../../../../../modules/sync/inbox";
import type { Request } from "./exchange";
import { validId } from "./collections";
import { validCursor } from "./pages";
import { sealRecord, openRecord } from "./encryption";
import type { EncryptedRecord, RecordOpener, RecordScope } from "./encryption";

function integer(value: unknown): value is number {
  return (
    typeof value === "number" &&
    Math.floor(value) === value &&
    value >= 0 &&
    value <= 9007199254740991
  );
}

function accountId(owner: string): boolean {
  if (owner.length !== 64) {
    return false;
  }
  for (let i = 0; i < owner.length; i++) {
    const c = owner.charCodeAt(i);
    if (!((c >= 48 && c <= 57) || (c >= 97 && c <= 102))) {
      return false;
    }
  }
  return true;
}
// These protocol names are durable original bytes. Authentication and device
// transaction signatures belong to the transport, outside the encrypted body.
export function sealRequest(
  request: Request,
  owner: string,
  client: string,
  key: number[],
  randomNonce: () => number[] | undefined,
  accepts?: RecordScope
): string | undefined {
  if (
    request.complete ||
    !integer(request.since) ||
    !accountId(owner) ||
    !validId(client) ||
    client.length > 63 ||
    !validCursor(request.cursor, request.since) ||
    request.writes.length > 16 ||
    (request.cursor !== "" && request.writes.length !== 0)
  ) {
    return undefined;
  }
  const body: Record<string, unknown> = {
    protocol_version: 6,
    app_id: "inbe",
    user_id_hash: owner,
    client_id: client,
    since_server_version: request.since,
    encrypted_records_only: true,
    record_limit: 16,
    client_capabilities: [
      "v6-device-transactions",
      "encrypted-primary",
      "content-free-deletions"
    ]
  };
  if (request.cursor !== "") {
    body.record_cursor = parseJson(request.cursor).value;
  }
  const records: EncryptedRecord[] = [];
  for (let i = 0; i < request.writes.length; i++) {
    const nonce = randomNonce();
    if (nonce === undefined) {
      return undefined;
    }
    const record = sealRecord(request.writes[i], key, nonce, accepts);
    if (record === undefined) {
      return undefined;
    }
    records.push(record);
  }
  body.encrypted_records = records;
  const text = JSON.stringify(body);
  return byteLength(text) <= 1000000 ? text : undefined;
}

export function openPage(
  reply: string,
  key: number[],
  accepts?: RecordScope,
  opener?: RecordOpener
): Page | undefined {
  if (reply.charAt(0) !== "{" || byteLength(reply) >= 5242880) {
    return undefined;
  }
  const parsed = parseJson(reply);
  if (!parsed.ok || !isObject(parsed.value)) {
    return undefined;
  }
  const value = parsed.value;
  if (
    value.status !== "ok" ||
    !integer(value.server_version) ||
    (accepts !== undefined &&
      (value.protocol_version !== 6 ||
        value.encrypted_records_only !== true ||
        !isObject(value.changes)))
  ) {
    return undefined;
  }
  let cursor = "";
  if (value.record_cursor !== undefined) {
    if (value.changes_complete !== false) {
      return undefined;
    }
    cursor = JSON.stringify(value.record_cursor);
    if (!validCursor(cursor, 0)) {
      return undefined;
    }
  } else if (value.changes_complete !== true) {
    return undefined;
  }
  let source: unknown[] = [];
  if (value.changes !== undefined) {
    if (!isObject(value.changes)) {
      return undefined;
    }
    if (value.changes.encrypted_records !== undefined) {
      if (
        !Array.isArray(value.changes.encrypted_records) ||
        value.changes.encrypted_records.length > 16
      ) {
        return undefined;
      }
      source = value.changes.encrypted_records;
    }
  }
  const records: RemoteWrite[] = [];
  for (let i = 0; i < source.length; i++) {
    const opened = openRecord(key, source[i], accepts, opener);
    if (!opened.ok) {
      return undefined;
    }
    if (opened.record !== undefined) {
      records.push(opened.record);
    }
  }
  return { version: value.server_version, cursor, records };
}
