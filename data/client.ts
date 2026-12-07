import { signal,randomId } from "ziran";
import { documents } from "../../../modules/storage/documents";
import { now } from "../../../modules/time/time";
import { createStore } from "./store";
import { prototypeRecords } from "./migrate";
import { emptyRecords } from "./wire";
import type { Records } from "./records";

const storage = documents("habits"), store = createStore(storage);
export function newId(prefix:string): string { return `${prefix}-${randomId()}`; }
const initial = store.read();
export const model = signal(initial.records);
export const readStatus = signal(initial.status);
export const writeStatus = signal(initial.status);
export function patch(): Records { const value = emptyRecords("");value.initialized = true;return value; }
export function commit(rows:Records): boolean {
  if (readStatus.value !== "ok") return false;
  const result = store.commit({base:model.value.revision,id:newId("write"),records:rows});
  writeStatus.value = result.status;
  if (result.status !== "ok") return false;
  const next = store.read();
  readStatus.value = next.status;
  if (next.status !== "ok") return false;
  model.value = next.records;
  return true;
}
export function setting(key:string): string {
  const rows = model.value.settings;
  for (let i = 0; i < rows.length; i++) if (rows[i].key === key) return rows[i].value;
  return "";
}
export function setSetting(key:string,value:string): boolean {
  const change = patch();change.settings.push({key,value,updated_at:now()});return commit(change);
}
if (initial.status === "ok" && initial.records.revision === "local-0") {
  const migrated = prototypeRecords();
  if (migrated.ok) commit(migrated.records);
  else writeStatus.value = "failed";
}
