import { signal, randomId } from "ziran";
import { now } from "ziran/time/time";
import type { DocumentWrite } from "ziran/storage/documents";
import { emptyRecords, validate } from "./wire";
import type { Records, Commit } from "./records";
import type { RecordRead, RecordStore, Committed } from "./contracts";
import type { Status } from "./endpoints";

let store: RecordStore | undefined, committed: Committed | undefined;
export const model = signal(emptyRecords(""));
export const recordOwner = signal(0),
  readStatus = signal<Status>("unavailable"),
  writeStatus = signal<Status | "pending">("ok");

// One accepted commit for the active record store awaits a durable receipt.
interface PendingCommit {
  write: DocumentWrite;
  preview?: Records;
  before: Records;
  change: Commit;
  after?: Committed;
  onDurable?: () => void;
  owner: number;
}

let pending: PendingCommit | undefined;

export function newId(prefix: string): string {
  return `${prefix}-${randomId()}`;
}

export function clearRecordStore(status: Status = "unavailable") {
  pending = undefined;
  store = undefined;
  committed = undefined;
  recordOwner.value++;
  writeStatus.value = "ok";
  model.value = emptyRecords("");
  readStatus.value = status;
}

export function accountScoped(): boolean {
  return store?.accountScoped === true;
}

export function checkedStore(value: RecordStore): RecordStore {
  return {
    accountScoped: value.accountScoped,
    read: () => {
      const result = value.read();
      if (result.status !== "ok" || result.records === undefined) {
        return result;
      }
      const copy = JSON.parse(JSON.stringify(result.records)) as unknown;
      return validate(copy, "records")
        ? { status: "ok", records: copy as Records }
        : { status: "failed", records: emptyRecords("") };
    },
    commit: value.commit
  };
}

export function setRecordStore(value: RecordStore, after?: Committed): Status {
  pending = undefined;
  store = value;
  committed = after;
  recordOwner.value++;
  writeStatus.value = "ok";
  model.value = emptyRecords("");
  readStatus.value = "unavailable";
  return refreshRecords();
}

// Polls the accepted commit handle. done() is the only point where the change
// is reported as written: the document is durable before sync may upload it.
export function settleWrites(): boolean {
  const held = pending;
  if (held === undefined) {
    return false;
  }
  let status: Status = "ok";
  if (!held.write.done()) {
    if (pending !== held) {
      return false;
    }
    if (held.write.failed()) {
      status = "failed";
    } else {
      if (pending !== held || !held.write.conflict()) {
        return false;
      }
      status = "conflict";
    }
  }
  if (pending !== held) {
    // Polling a host-owned receipt can switch accounts and queue a new write.
    return false;
  }
  pending = undefined;
  writeStatus.value = status;
  if (held.owner === recordOwner.value) {
    refreshRecords();
  }
  if (status === "ok" && held.owner === recordOwner.value && held.after !== undefined) {
    held.after(held.before, held.change);
  }
  if (
    status === "ok" &&
    held.owner === recordOwner.value &&
    held.onDurable !== undefined
  ) {
    held.onDurable();
  }
  return true;
}

export function refreshRecords(): Status {
  const active = store,
    owner = recordOwner.value;
  if (!active) {
    return "unavailable";
  }
  const preview =
    pending !== undefined && pending.owner === owner ? pending.preview : undefined;
  const result: RecordRead =
    preview === undefined ? active.read() : { status: "ok", records: preview };
  if (owner !== recordOwner.value) {
    return "conflict";
  }
  let status: Status = result.status,
    next = emptyRecords("");
  if (status === "ok" && result.records !== undefined) {
    next = result.records;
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

export function commit(
  rows: Records,
  owner = recordOwner.value,
  onDurable?: () => void
): boolean {
  const active = store,
    after = committed,
    before = model.value;
  if (owner !== recordOwner.value || readStatus.value !== "ok" || !active) {
    return false;
  }
  if (pending !== undefined) {
    // One accepted write at a time: overlapping commits would lose their
    // handles. A change during flight waits for the settle and is retried.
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
  if (result.write !== undefined) {
    pending = {
      write: result.write,
      preview: result.preview,
      before,
      change,
      after,
      onDurable,
      owner
    };
    writeStatus.value = "pending";
    if (result.preview !== undefined) {
      refreshRecords();
    }
    // Success surfaces only when the write is durable (settleWrites).
    return false;
  }
  writeStatus.value =
    result.status === "ok" && !result.revision ? "failed" : result.status;
  if (writeStatus.value === "conflict") {
    refreshRecords();
  }
  if (writeStatus.value !== "ok") {
    return false;
  }
  // A durable receipt remains successful even if the following read fails.
  // Never repeat a purchase or an award merely because its refresh failed.
  refreshRecords();
  if (owner === recordOwner.value && after) {
    after(before, change);
  }
  if (owner === recordOwner.value && onDurable !== undefined) {
    onDurable();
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

export function setSetting(
  key: string,
  value: string,
  onDurable?: () => void
): boolean {
  const change = patch();
  // A setting saved first, such as the language, must not keep a new profile
  // from getting its starter habits.
  change.initialized = false;
  change.settings.push({ key, value, updated_at: now() });
  return commit(change, recordOwner.value, onDurable);
}
