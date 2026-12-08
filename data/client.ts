import { signal, randomId } from "ziran";
import { now } from "../../../../modules/time/time";
import { emptyRecords, validate } from "./wire";
import type { Records, Commit } from "./records";
import type { RecordStore, Committed } from "./contracts";
import type { Status } from "./endpoints";

let store: RecordStore | undefined, committed: Committed | undefined;
export const model = signal(emptyRecords(""));
export const recordOwner = signal(0),
  readStatus = signal<Status>("unavailable"),
  writeStatus = signal<Status>("ok");

export function newId(prefix: string): string {
  return `${prefix}-${randomId()}`;
}

export function clearRecordStore(status: Status = "unavailable") {
  store = undefined;
  committed = undefined;
  recordOwner.value++;
  writeStatus.value = "ok";
  model.value = emptyRecords("");
  readStatus.value = status;
}

export function setRecordStore(value: RecordStore, after?: Committed): Status {
  store = value;
  committed = after;
  recordOwner.value++;
  writeStatus.value = "ok";
  model.value = emptyRecords("");
  readStatus.value = "unavailable";
  return refreshRecords();
}

export function refreshRecords(): Status {
  const active = store,
    owner = recordOwner.value;
  if (!active) {
    return "unavailable";
  }
  const result = active.read();
  if (owner !== recordOwner.value) {
    return "conflict";
  }
  let status: Status = result.status,
    next = emptyRecords("");
  if (status === "ok" && result.records !== undefined) {
    const copy = JSON.parse(JSON.stringify(result.records)) as unknown;
    if (validate(copy, "records")) {
      next = copy as Records;
    } else {
      status = "failed";
    }
  } else if (status === "ok") {
    status = "failed";
  }
  if (
    status !== "ok" ||
    readStatus.value !== "ok" ||
    next.revision !== model.value.revision
  ) {
    model.value = next;
  }
  readStatus.value = status;
  return status;
}

export function patch(): Records {
  const value = emptyRecords("");
  value.initialized = true;
  return value;
}

export function commit(rows: Records, owner = recordOwner.value): boolean {
  const active = store,
    after = committed,
    before = model.value;
  if (owner !== recordOwner.value || readStatus.value !== "ok" || !active) {
    return false;
  }
  if (!validate(rows, "rows")) {
    writeStatus.value = "invalid";
    return false;
  }
  const change: Commit = {
    base: before.revision,
    id: newId("write"),
    records: JSON.parse(JSON.stringify(rows)) as Records
  };
  const result = active.commit(change);
  if (owner !== recordOwner.value) {
    return false;
  }
  writeStatus.value =
    result.status === "ok" && !result.revision ? "failed" : result.status;
  if (writeStatus.value !== "ok") {
    return false;
  }
  // A durable receipt remains successful even if the following read fails.
  // Never repeat a purchase or an award merely because its refresh failed.
  refreshRecords();
  if (owner === recordOwner.value && after) {
    after(before, change);
  }
  return true;
}

export function setting(key: string): string {
  const rows = model.value.settings;
  for (let i = 0; i < rows.length; i++) {
    if (rows[i].key === key) {
      return rows[i].value;
    }
  }
  return "";
}

export function setSetting(key: string, value: string): boolean {
  const change = patch();
  change.settings.push({ key, value, updated_at: now() });
  return commit(change);
}
