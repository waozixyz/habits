import { signal } from "ziran";
import {
  setRecordStore,
  clearRecordStore,
  refreshRecords,
  recordOwner,
  readStatus,
  settleWrites
} from "../data/client";
import { setLinkStore, refreshLinks, settleLinks } from "../links/client";
import { recordEvents } from "./events";
import { validate } from "../data/wire";
import type { HabitsHost, SyncState, AccountRead, SyncRead } from "./contracts";
import type { Account } from "../data/records";
import type { Status } from "../data/endpoints";

let host: HabitsHost | undefined,
  hostOwner = 0,
  accountReported = false,
  boundAccount: string | undefined;
export const account = signal<Account>({ id: "", name: "" }),
  accountStatus = signal<Status>("unavailable"),
  entityStatus = signal<Status>("unavailable");
export const syncState = signal<SyncState>({ pending: false, revision: "" }),
  syncStatus = signal<Status>("unavailable");

function current(generation: number, owner: number): boolean {
  return generation === hostOwner && owner === recordOwner.value;
}

function refreshAccount(active: HabitsHost, generation: number, owner: number): Status {
  const result: AccountRead | undefined = active.account ? active.account() : undefined;
  if (!current(generation, owner)) {
    return "conflict";
  }
  if (result !== undefined) {
    accountReported = true;
  }
  let status: Status = result === undefined ? "unavailable" : result.status,
    next: Account = { id: "", name: "" };
  if (result !== undefined && status === "ok") {
    const copy = JSON.parse(JSON.stringify(result.account || {})) as unknown;
    if (validate(copy, "account")) {
      next = copy as Account;
    } else {
      status = "failed";
    }
  }
  account.value = next;
  accountStatus.value = status;
  return status;
}

export function sync(operation: number): Status {
  if (operation !== 0 && operation !== 1) {
    return "invalid";
  }
  const owner = recordOwner.value,
    generation = hostOwner;
  const result: SyncRead =
    host && host.sync ? host.sync(operation) : { status: "unavailable" };
  if (owner !== recordOwner.value || generation !== hostOwner) {
    return "conflict";
  }
  let status: Status = result.status,
    next: SyncState = { pending: false, revision: "" };
  if (status === "ok") {
    if (validate(result.data, "sync")) {
      next = { pending: result.data!.pending, revision: result.data!.revision };
    } else {
      status = "failed";
    }
  }
  syncState.value = next;
  syncStatus.value = status;
  return status;
}

function resetScopedStatus() {
  entityStatus.value = "unavailable";
  syncState.value = { pending: false, revision: "" };
  syncStatus.value = "unavailable";
}

function clearScope(status: Status) {
  boundAccount = undefined;
  resetScopedStatus();
  clearRecordStore(status);
  setLinkStore({});
}

function bindScope(value: HabitsHost, generation: number, identity: string): Status {
  boundAccount = identity;
  resetScopedStatus();
  setLinkStore({});
  const owner = recordOwner.value + 1;
  const status: Status = setRecordStore(value.records, (before, change) => {
    if (!current(generation, owner)) {
      return;
    }
    const events = recordEvents(before, change.records);
    if (events.length) {
      const delivered: Status = value.entity ? value.entity(events) : "unavailable";
      if (current(generation, owner)) {
        entityStatus.value = delivered;
      }
    }
    if (current(generation, owner)) {
      sync(1);
    }
  });
  if (!current(generation, owner)) {
    return "conflict";
  }
  setLinkStore(value.links || {});
  if (!current(generation, owner)) {
    return "conflict";
  }
  sync(0);
  return current(generation, owner) ? status : "conflict";
}

export function setHost(value: HabitsHost): Status {
  host = value;
  hostOwner++;
  accountReported = false;
  account.value = { id: "", name: "" };
  accountStatus.value = "unavailable";
  clearScope("unavailable");
  return refreshHost();
}

// The embedding host calls this after its account/sync work, not on a timer.
export function refreshHost(): Status {
  const active = host,
    owner = recordOwner.value,
    generation = hostOwner;
  if (!active) {
    return "unavailable";
  }
  const identity: Status = refreshAccount(active, generation, owner);
  if (!current(generation, owner)) {
    return "conflict";
  }
  if (accountReported && identity !== "ok" && identity !== "missing") {
    if (boundAccount !== undefined || readStatus.value !== identity) {
      clearScope(identity);
    }
    return identity;
  }
  const next = identity === "ok" ? "account:" + account.value.id : identity;
  if (boundAccount !== next) {
    return bindScope(active, generation, next);
  }
  sync(0);
  if (!current(generation, owner)) {
    return "conflict";
  }
  refreshRecords();
  if (!current(generation, owner)) {
    return "conflict";
  }
  refreshLinks();
  if (!current(generation, owner)) {
    return "conflict";
  }
  settleWrites();
  if (!current(generation, owner)) {
    return "conflict";
  }
  settleLinks();
  return current(generation, owner) ? readStatus.value : "conflict";
}
