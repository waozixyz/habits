import { parseJson } from "ziran";
import { sha256 } from "../../../modules/crypto/sha256";
import { copyObject, isObject, mergeObject } from "../../../modules/json/json";
import { decodeRecords, emptyRecords, encodeCommit, validate } from "./wire";
import type { Records, Commit } from "./records";
import type { Status } from "./endpoints";

export const documentName = "habits-v1.json";
export interface DocumentStorage {
  read: (name:string) => {ok:boolean; missing:boolean; text:string};
  write: (name:string,text:string) => boolean;
}
interface Document {
  [key:string]: unknown;
  version: number;
  records: string;
  receipts: Record<string,unknown>;
}
interface Snapshot {status:Status; records:Records; document:Document}
function load(storage: DocumentStorage): Snapshot {
  const contents = storage.read(documentName);
  const empty: Document = {version:1,records:"",receipts:{}};
  if (!contents.ok) return {status:"unavailable",records:emptyRecords(""),document:empty};
  if (contents.missing) return {status:"ok",records:emptyRecords("local-0"),document:empty};
  const parsed = parseJson(contents.text);
  if (!parsed.ok || !isObject(parsed.value) || parsed.value.version !== 1 ||
      !isObject(parsed.value.receipts) || typeof parsed.value.records !== "string")
    return {status:"failed",records:emptyRecords(""),document:empty};
  const records = decodeRecords(parsed.value.records);
  return {status:records.ok ? "ok" : "failed",records:records.records,document:parsed.value as Document};
}
function mergeRows(before: unknown[], changes: unknown[], group: string): unknown[] {
  const rows: Record<string,unknown>[] = [];
  for (let i = 0; i < before.length; i++) rows.push(before[i] as Record<string,unknown>);
  for (let i = 0; i < changes.length; i++) {
    const change = changes[i] as Record<string,unknown>;
    let at = 0;
    while (at < rows.length && !(group === "days"
      ? rows[at].habit_id === change.habit_id && rows[at].local_date === change.local_date
      : group === "settings" ? rows[at].key === change.key : rows[at].id === change.id)) at++;
    if (at < rows.length) rows[at] = mergeObject(rows[at],change);
    else rows.push(change);
  }
  return rows;
}
export function mergeRecords(before: Records, changes: Records, revision: string): Records {
  const result = copyObject(before) as Records;
  result.revision = revision;
  result.initialized = before.initialized || changes.initialized;
  const groups = ["habits","days","entries","changes","rewards","wallet","settings"];
  for (let i = 0; i < groups.length; i++) {
    const group = groups[i];
    result[group] = mergeRows(before[group] as unknown[],changes[group] as unknown[],group);
  }
  return result;
}
export function createStore(storage: DocumentStorage) {
  function read(): {status:Status; records:Records} {
    const result = load(storage);
    return {status:result.status,records:result.records};
  }
  function commit(change: Commit): {status:Status; revision:string} {
    if (!change.id || !change.base || !validate(change.records,"rows")) return {status:"invalid",revision:""};
    const revision = sha256(encodeCommit(change)), before = load(storage);
    if (before.status !== "ok") return {status:before.status,revision:""};
    const previous = before.document.receipts[change.id];
    if (previous !== undefined) {
      if (typeof previous !== "string") return {status:"failed",revision:""};
      return previous === revision ? {status:"ok",revision} : {status:"conflict",revision:""};
    }
    if (before.records.revision !== change.base) return {status:"conflict",revision:""};
    const next = copyObject(before.document) as Document;
    next.records = JSON.stringify(mergeRecords(before.records,change.records,revision));
    next.receipts = copyObject(before.document.receipts);
    next.receipts[change.id] = revision;
    if (!storage.write(documentName,JSON.stringify(next))) return {status:"failed",revision:""};
    return {status:"ok",revision};
  }
  return {read,commit};
}
