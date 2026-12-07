import { accountDocuments } from "../../../modules/storage/accounts";
import type { AccountScope } from "../../../modules/storage/accounts";
import type { DocumentStorage } from "../../../modules/storage/documents";
import { acknowledge as acknowledgeWrites, emptyOutbox, validOutbox } from "../../../modules/sync/outbox";
import type { Outbox, PendingWrite } from "../../../modules/sync/outbox";
import { copyObject } from "../../../modules/json/json";
import { documentName, load, prepareDocument } from "./document";
import type { Document, Snapshot } from "./document";
import { createStore } from "./store";
import { mergeRecords } from "./merge";
import { queueChanges } from "./queue";
import type { Commit } from "./records";
import type { Status } from "./endpoints";

function validAccountDocument(document:Document): boolean {
  return document.outbox === undefined || validOutbox(document.outbox);
}
function outbox(document:Document): Outbox {
  return document.outbox === undefined ? emptyOutbox() : document.outbox as Outbox;
}
function prepareAccountDocument(before:Snapshot, change:Commit, revision:string): Document | undefined {
  const records = mergeRecords(before.records,change.records,revision,Math.floor(Date.now()/1000));
  const next = prepareDocument(before.document,records,change.id);
  if (next === undefined) return undefined;
  const queued = queueChanges(outbox(before.document),records,change.records);
  if (queued === undefined) return undefined;
  next.outbox = queued;
  return next;
}
// A store captures one owner/server pair. Account switching creates another
// store; it never renames, imports or writes the standalone guest document.
export function createAccountStore(storage:DocumentStorage, scope:AccountScope) {
  const scoped = accountDocuments(storage,scope), store = createStore(scoped,prepareAccountDocument,validAccountDocument);
  function uploads(limit:number): {status:Status; writes:PendingWrite[]} {
    if (Math.floor(limit) !== limit || limit < 0 || limit > 9007199254740991) return {status:"invalid",writes:[]};
    const before = load(scoped,validAccountDocument);
    if (before.status !== "ok") return {status:before.status,writes:[]};
    const pending = outbox(before.document), writes:PendingWrite[] = [];
    for (let i=0;i<pending.writes.length && i<limit;i++) writes.push(pending.writes[i]);
    return {status:"ok",writes};
  }
  function acknowledge(sequences:number[]): Status {
    const before = load(scoped,validAccountDocument);
    if (before.status !== "ok") return before.status;
    const pending = outbox(before.document), queued = acknowledgeWrites(pending,sequences);
    if (queued === undefined) return "invalid";
    if (queued === pending) return "ok";
    const next = copyObject(before.document) as Document;
    next.outbox = queued;
    return scoped.write(documentName,JSON.stringify(next)) ? "ok" : "failed";
  }
  return {read:store.read,commit:store.commit,uploads,acknowledge};
}
