import { downloadPageLimit } from "waozi/entity/inbe-wire";
import { parseJson } from "ziran";
import { isObject } from "ziran/json/json";
import { byteLength } from "ziran/text/utf8";
import type { Page, RemoteWrite } from "ziran/sync/inbox";
import { validCursor, validId } from "waozi/entity/inbe-cursor";
import { collectionIndex } from "./collections";
import { text } from "./values";
import { borrowLimitKey } from "./settings";

function integer(value: unknown): value is number {
  return (
    typeof value === "number" &&
    Math.floor(value) === value &&
    value >= 0 &&
    value <= 9007199254740991
  );
}

// Accept decrypted records only. Authentication and decryption must have already
// succeeded in the transport module before its caller supplies this page.
export function preparePage(page: Page, since: number): Page | undefined {
  if (
    !isObject(page) ||
    !integer(page.version) ||
    typeof page.cursor !== "string" ||
    !validCursor(page.cursor, since) ||
    !Array.isArray(page.records) ||
    page.records.length > downloadPageLimit
  ) {
    return undefined;
  }
  const records: RemoteWrite[] = [];
  for (let i = 0; i < page.records.length; i++) {
    const remote = page.records[i];
    if (!isObject(remote) || typeof remote.collection !== "string") {
      return undefined;
    }
    const index = collectionIndex(remote.collection);
    if (index < 0) {
      continue;
    }
    if (index === 6 && remote.id !== borrowLimitKey) {
      continue;
    }
    if (
      typeof remote.id !== "string" ||
      !validId(remote.id) ||
      !integer(remote.updated_at) ||
      remote.updated_at <= 0 ||
      remote.updated_at > 253402300799999 ||
      !integer(remote.deleted_at) ||
      typeof remote.document !== "string"
    ) {
      return undefined;
    }
    if (remote.deleted_at > 0) {
      records.push({
        collection: remote.collection,
        id: remote.id,
        updated_at: remote.updated_at,
        deleted_at: remote.deleted_at,
        document: ""
      });
      continue;
    }
    if (byteLength(remote.document) > 131056 || remote.document.charAt(0) !== "{") {
      return undefined;
    }
    const parsed = parseJson(remote.document);
    if (!parsed.ok || !isObject(parsed.value)) {
      return undefined;
    }
    const id =
      index === 1
        ? text(parsed.value.habit_id, "") + ":" + text(parsed.value.local_date, "")
        : index === 6
          ? text(parsed.value.key, "")
          : text(parsed.value.id, "");
    if (id !== remote.id) {
      return undefined;
    }
    records.push(remote);
  }
  return { version: page.version, cursor: page.cursor, records };
}
