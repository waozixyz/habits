import { parseJson } from "ziran";
import { isObject } from "ziran/json/json";
import { sha256 } from "ziran/crypto/sha256";
import { verify } from "ziran/mldsa44/keys";
import { now } from "ziran/time/time";
import { byteLength } from "ziran/text/utf8";
import type { LegacyImportResult } from "../data/legacy-import";
import {
  legacyHabitsBatchBytes,
  legacyHabitsEndpoint,
  validLegacyBatch,
  validLegacyUser
} from "../imports/breeze-contract";
import type { LegacyHabitsBatch, LegacyHabitsScope } from "../imports/breeze-contract";
import { endpoints } from "../data/endpoints";
import type { RecordReceipt, RecordStore } from "../data/contracts";
import type { Commit } from "../data/records";
import { encodeCommit, validate } from "../data/wire";
import type { HostAccount, SyncRead } from "./contracts";
import {
  recordCommitResult,
  recordsRequestProof,
  requestLifetime
} from "./installed-protocol";

export interface InstalledRecordOwner {
  scope: LegacyHabitsScope;
  publicKey: string;
  account: () => HostAccount;
  records: RecordStore;
  commitResult: (id: string, revision: string) => RecordReceipt;
  sync: (operation: number) => SyncRead;
  committed: (requestSync?: boolean) => void;
  routineSteps?: (payload: Record<string, unknown>) => string;
  importLegacy?: (batch: LegacyHabitsBatch) => LegacyImportResult;
}

interface CommitResult {
  id: string;
  revision: string;
  receipt: RecordReceipt;
}

const invalid = '{"status":"invalid"}',
  unavailable = '{"status":"unavailable"}',
  conflict = '{"status":"conflict"}',
  pending = '{"status":"pending"}',
  chunkSize = 32 * 1024;

function encodeReceipt(receipt: RecordReceipt): string {
  return receipt.status === "ok"
    ? JSON.stringify({ status: "ok", data: { revision: receipt.revision } })
    : JSON.stringify({ status: receipt.status });
}

/** Serve the selected account from Habits' own store and sync session. */
export function createInstalledRecordService(
  current: () => InstalledRecordOwner | undefined,
  local?: (user: string) => InstalledRecordOwner | undefined
) {
  let previous: InstalledRecordOwner | undefined;
  let committing: CommitResult | undefined;
  let snapshot: { revision: string; contents: string } | undefined;

  function result(owner: InstalledRecordOwner, write: CommitResult): string {
    const receipt = write.receipt;
    const operation = receipt.write;
    if (operation === undefined) {
      return encodeReceipt(receipt);
    }
    if (operation.done()) {
      write.receipt = { status: "ok", revision: receipt.revision };
      owner.committed();
    } else if (operation.conflict()) {
      write.receipt = { status: "conflict", revision: "" };
    } else if (operation.failed()) {
      write.receipt = { status: "failed", revision: "" };
    } else {
      return pending;
    }
    return encodeReceipt(write.receipt);
  }

  function activeOwner(user: string | undefined) {
    const owner =
      user === undefined ? current() : local === undefined ? undefined : local(user);
    if (owner !== previous) {
      previous = owner;
      committing = undefined;
      snapshot = undefined;
    }
    return owner;
  }

  function read(owner: InstalledRecordOwner, payload: Record<string, unknown>): string {
    const offset = payload.offset;
    if (typeof offset !== "number" || offset < 0 || Math.floor(offset) !== offset) {
      return invalid;
    }
    if (offset === 0 || snapshot?.revision !== payload.revision) {
      const records = owner.records.read();
      if (records.status !== "ok") {
        if (offset === 0) {
          snapshot = undefined;
        }
        return JSON.stringify({ status: records.status });
      }
      if (offset === 0 && payload.revision === records.records.revision) {
        return JSON.stringify({
          status: "ok",
          data: { revision: records.records.revision, unchanged: true }
        });
      }
      if (offset !== 0 && payload.revision !== records.records.revision) {
        return conflict;
      }
      if (snapshot === undefined || snapshot.revision !== records.records.revision) {
        snapshot = {
          revision: records.records.revision,
          contents: JSON.stringify(records.records)
        };
      }
    }
    const saved = snapshot;
    if (
      saved === undefined ||
      offset >= saved.contents.length ||
      (offset !== 0 && payload.revision !== saved.revision)
    ) {
      return conflict;
    }
    let end = Math.min(offset + chunkSize, saved.contents.length);
    if (end < saved.contents.length) {
      const last = saved.contents.charCodeAt(end - 1);
      if (last >= 0xd800 && last <= 0xdbff) {
        end--;
      }
    }
    return JSON.stringify({
      status: "ok",
      data: {
        revision: saved.revision,
        chunk: saved.contents.slice(offset, end),
        next: end < saved.contents.length ? end : 0
      }
    });
  }

  function handle(message: string): string {
    if (message === "api") {
      return '{"id":"habits","api":1}';
    }
    const decoded = parseJson(message);
    const envelope = decoded.value;
    if (
      !decoded.ok ||
      !isObject(envelope) ||
      !isObject(envelope.scope) ||
      typeof envelope.endpoint !== "string" ||
      typeof envelope.request !== "string"
    ) {
      return invalid;
    }
    const endpoint = envelope.endpoint,
      request = envelope.request,
      user = envelope.scope.localUser;
    if (
      user !== undefined &&
      (!validLegacyUser(user) ||
        envelope.scope.owner !== "" ||
        envelope.scope.node !== "")
    ) {
      return invalid;
    }
    const owner = activeOwner(user as string | undefined);
    if (
      owner === undefined ||
      envelope.scope.owner !== owner.scope.owner ||
      envelope.scope.node !== owner.scope.node ||
      user !== owner.scope.localUser
    ) {
      return unavailable;
    }
    if (user === undefined) {
      if (
        typeof envelope.signature !== "string" ||
        typeof envelope.issued !== "number" ||
        Math.floor(envelope.issued) !== envelope.issued ||
        Math.abs(now() - envelope.issued) > requestLifetime
      ) {
        return invalid;
      }
      const proof = verify(
        owner.publicKey,
        recordsRequestProof(owner.scope, endpoint, request, envelope.issued),
        envelope.signature
      );
      if (!proof.ok || !proof.valid) {
        return unavailable;
      }
    }
    if (
      endpoint === legacyHabitsEndpoint &&
      byteLength(request) > legacyHabitsBatchBytes
    ) {
      return invalid;
    }
    const parsed = parseJson(request);
    const payload = parsed.value;
    if (!parsed.ok || !isObject(payload)) {
      return invalid;
    }
    if (endpoint === legacyHabitsEndpoint) {
      if (
        !validLegacyBatch(payload, request) ||
        (user !== undefined && user !== payload.sourceUser)
      ) {
        return invalid;
      }
      if (owner.importLegacy === undefined) {
        return unavailable;
      }
      const imported = owner.importLegacy(payload);
      if (imported.changed) {
        snapshot = undefined;
        owner.committed(user === undefined && payload.syncEnabled !== false);
      }
      return imported.status === "ok"
        ? encodeReceipt({ status: "ok", revision: payload.id })
        : JSON.stringify({ status: imported.status });
    }
    if (endpoint === "habits.v1.routine-steps" && user === undefined) {
      return owner.routineSteps ? owner.routineSteps(payload) : unavailable;
    }
    if (endpoint === endpoints.account) {
      return JSON.stringify({ status: "ok", data: owner.account() });
    }
    if (endpoint === endpoints.read) {
      return read(owner, payload);
    }
    if (endpoint === endpoints.sync) {
      const operation = payload.operation;
      return operation === 0 || operation === 1
        ? JSON.stringify(owner.sync(operation === 1 ? 1 : 0))
        : invalid;
    }
    const id = payload.id;
    if (typeof id !== "string" || !id) {
      return invalid;
    }
    const write = committing;
    if (endpoint === recordCommitResult) {
      const revision = payload.revision;
      if (typeof revision !== "string" || revision.length !== 64) {
        return invalid;
      }
      if (write !== undefined && write.id === id) {
        return write.revision === revision ? result(owner, write) : conflict;
      }
      return encodeReceipt(owner.commitResult(id, revision));
    }
    if (
      endpoint !== endpoints.commit ||
      typeof payload.base !== "string" ||
      !payload.base ||
      !validate(payload.records, "rows")
    ) {
      return invalid;
    }
    const change = payload as Commit;
    const revision = sha256(encodeCommit(change));
    if (write !== undefined && write.id === id) {
      return write.revision === revision ? result(owner, write) : conflict;
    }
    if (write !== undefined && result(owner, write) === pending) {
      return unavailable;
    }
    const saved = owner.commitResult(id, revision);
    if (saved.status !== "missing") {
      return encodeReceipt(saved);
    }
    const receipt = owner.records.commit(change);
    if (receipt.write !== undefined) {
      committing = { id, revision, receipt };
      return result(owner, committing);
    }
    if (receipt.status === "ok") {
      owner.committed();
    }
    return encodeReceipt(receipt);
  }

  function frame(owner: InstalledRecordOwner | undefined) {
    const write = committing;
    if (
      owner !== undefined &&
      owner === previous &&
      write !== undefined &&
      write.receipt.write !== undefined
    ) {
      result(owner, write);
    }
  }

  return { handle, frame };
}
