import { isHex } from "ziran/bytes/hex";
import { sha256 } from "ziran/crypto/sha256";
import { isObject } from "ziran/json/json";
import { validId } from "waozi/entity/inbe-cursor";
import type { AccountScope } from "ziran/storage/accounts";
import { byteLength } from "ziran/text/utf8";
import { indexRows, recordGroups } from "../data/merge";
import type { Records } from "../data/records";
import { validate } from "../data/wire";

export const legacyHabitsEndpoint = "habits.v1.records.import-legacy";
export const legacyHabitsBatchRows = 256;
// The payload is a JSON string in the installed envelope. Leave room for
// its scope, signature and Android's UTF-16 representation in Binder.
export const legacyHabitsBatchBytes = 240 * 1024;

export interface LegacyHabitsScope extends AccountScope {
  localUser?: string;
}

export interface LegacyHabitsBatch {
  id: string;
  sourceUser: string;
  syncEnabled?: boolean;
  records: Records;
}

export function validLegacyUser(value: unknown): value is string {
  return typeof value === "string" && value.length <= 64 && validId(value);
}

export function localHabitsScope(user: string): AccountScope {
  return { owner: "breeze-device-user:" + user, node: "local:breeze" };
}

export function legacyBatchId(sourceUser: string, records: Records): string {
  return sha256(JSON.stringify([sourceUser, records]));
}

export function validLegacyBatch(
  value: unknown,
  request: string
): value is LegacyHabitsBatch {
  if (
    !isObject(value) ||
    typeof value.id !== "string" ||
    !isHex(value.id, 64) ||
    !validLegacyUser(value.sourceUser) ||
    (value.syncEnabled !== undefined && typeof value.syncEnabled !== "boolean") ||
    byteLength(JSON.stringify(request)) > legacyHabitsBatchBytes ||
    !isObject(value.records) ||
    value.records.initialized !== true ||
    value.records.revision !== ""
  ) {
    return false;
  }
  let count = 0;
  for (let i = 0; i < recordGroups.length; i++) {
    const rows = value.records[recordGroups[i]];
    if (!Array.isArray(rows)) {
      return false;
    }
    count += rows.length;
  }
  if (
    count === 0 ||
    count > legacyHabitsBatchRows ||
    !validate(value.records, "rows")
  ) {
    return false;
  }
  for (let i = 0; i < recordGroups.length; i++) {
    const group = recordGroups[i];
    const rows = value.records[group] as unknown[];
    if (Object.keys(indexRows(rows, group)).length !== rows.length) {
      return false;
    }
  }
  return value.id === legacyBatchId(value.sourceUser, value.records as Records);
}
