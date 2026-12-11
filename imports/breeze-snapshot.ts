import { openReadOnly } from "ziran/sqlite/sqlite";
import { byteLength } from "ziran/text/utf8";
import { recordGroups } from "../data/merge";
import type { Records } from "../data/records";
import { emptyRecords } from "../data/wire";
import { readBreezeDatabase, requireBreezeTable } from "./breeze-sqlite";
import {
  legacyBatchId,
  legacyHabitsBatchBytes as batchBytes,
  legacyHabitsBatchRows as batchRows,
  legacyHabitsEndpoint as endpoint,
  validLegacyUser
} from "./breeze-contract";
import type { LegacyHabitsBatch } from "./breeze-contract";

import {
  habitsRecordsCapability as capability,
  habitsRecordsVersion as version,
  recordsRequestProof as proof
} from "../host/installed-protocol";

export const legacyHabitsBatchBytes = batchBytes;
export const legacyHabitsBatchRows = batchRows;
export const legacyHabitsEndpoint = endpoint;
export const habitsRecordsCapability = capability;
export const habitsRecordsVersion = version;
export const recordsRequestProof = proof;
export type { LegacyHabitsBatch, LegacyHabitsScope } from "./breeze-contract";

function batchRecords(): Records {
  const records = emptyRecords("");
  records.initialized = true;
  return records;
}

/** Read a stable SQLite snapshot for an explicitly selected original user.
 *  Retain the snapshot until all returned batches have durable replies. */
export function readBreezeSnapshot(
  root: string,
  name: string,
  sourceUser: string,
  syncEnabled?: boolean
): LegacyHabitsBatch[] {
  if (!validLegacyUser(sourceUser)) {
    throw "breeze.user";
  }
  const database = openReadOnly(root, name);
  let records: Records;
  try {
    if (!database.ready()) {
      throw "breeze.database";
    }
    database.exec("PRAGMA trusted_schema=OFF; PRAGMA query_only=ON");
    requireBreezeTable(database, "users");
    const users = database.query("SELECT id FROM users WHERE id=? LIMIT 2", [
      sourceUser
    ]);
    if (users.length !== 1 || users[0].id !== sourceUser) {
      throw "breeze.user";
    }
    records = readBreezeDatabase(database, sourceUser);
  } finally {
    database.close();
  }

  const batches: LegacyHabitsBatch[] = [];
  let batch = batchRecords();
  // An ASCII hex ID always has the same escaped size as the empty placeholder.
  const upload = syncEnabled === false ? false : undefined;
  const emptyRequest = JSON.stringify({
    id: "",
    sourceUser,
    syncEnabled: upload,
    records: batch
  });
  const overhead = 64 + byteLength(JSON.stringify(emptyRequest));
  let bytes = overhead;
  let count = 0;
  function finish() {
    batches.push({
      id: legacyBatchId(sourceUser, batch),
      sourceUser,
      syncEnabled: upload,
      records: batch
    });
    batch = batchRecords();
    bytes = overhead;
    count = 0;
  }
  for (let i = 0; i < recordGroups.length; i++) {
    const group = recordGroups[i];
    const rows = records[group] as unknown[];
    for (let j = 0; j < rows.length; j++) {
      const row = rows[j];
      const rowBytes = byteLength(JSON.stringify(JSON.stringify(row))) - 2;
      if (overhead + rowBytes > legacyHabitsBatchBytes) {
        throw "breeze.limit";
      }
      let target = batch[group] as unknown[];
      if (
        count === legacyHabitsBatchRows ||
        bytes + rowBytes + (target.length ? 1 : 0) > legacyHabitsBatchBytes
      ) {
        finish();
        target = batch[group] as unknown[];
      }
      bytes += rowBytes + (target.length ? 1 : 0);
      target.push(row);
      count++;
    }
  }
  if (count > 0) {
    finish();
  }
  return batches;
}
