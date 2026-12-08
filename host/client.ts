import { signal } from "ziran";
import {
  setRecordStore,
  clearRecordStore,
  refreshRecords,
  recordOwner
} from "../data/client";
import { setLinkStore, refreshLinks } from "../links/client";
import { recordEvents } from "./events";
import { validate } from "../data/wire";
import type { HabitsHost, SyncState, AccountRead, SyncRead } from "./contracts";
import type { Account } from "../data/records";
import type { Status } from "../data/endpoints";

let host: HabitsHost | undefined,
  hostOwner = 0,
  identityPending = false;
export const account = signal<Account>({ id: "", name: "" }),
  accountStatus = signal<Status>("unavailable"),
  entityStatus = signal<Status>("unavailable");
export const syncState = signal<SyncState>({ pending: false, revision: "" }),
  syncStatus = signal<Status>("unavailable");

export function refreshAccount(): Status {
  const owner = recordOwner.value,
    generation = hostOwner;
  const result: AccountRead =
    host && host.account ? host.account() : { status: "unavailable" };
  if (owner !== recordOwner.value || generation !== hostOwner) {
    return "conflict";
  }
  let status: Status = result.status,
    next: Account = { id: "", name: "" };
  if (status === "ok") {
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

export function setHost(value: HabitsHost): Status {
  const generation = ++hostOwner;
  identityPending = false;
  host = value;
  entityStatus.value = "unavailable";
  account.value = { id: "", name: "" };
  accountStatus.value = "unavailable";
  syncState.value = { pending: false, revision: "" };
  syncStatus.value = "unavailable";
  setLinkStore(value.links || {});
  if (generation !== hostOwner) {
    return "conflict";
  }
  const status: Status = setRecordStore(value.records, (before, change) => {
    if (generation !== hostOwner) {
      return;
    }
    const owner = recordOwner.value,
      events = recordEvents(before, change.records);
    if (events.length) {
      const delivered: Status = value.entity ? value.entity(events) : "unavailable";
      if (owner === recordOwner.value) {
        entityStatus.value = delivered;
      }
    }
    if (owner === recordOwner.value) {
      sync(1);
    }
  });
  if (generation !== hostOwner) {
    return "conflict";
  }
  const owner = recordOwner.value;
  refreshAccount();
  if (owner === recordOwner.value && generation === hostOwner) {
    sync(0);
  }
  return status;
}
// The embedding host calls this after its account/sync work, not on a timer.
export function refreshHost(): Status {
  const active = host,
    owner = recordOwner.value,
    previous = account.value.id;
  if (!active) {
    return "unavailable";
  }
  refreshAccount();
  if (owner !== recordOwner.value) {
    return "conflict";
  }
  if (
    accountStatus.value !== "ok" &&
    accountStatus.value !== "missing" &&
    (previous !== "" || identityPending)
  ) {
    // A previously authenticated identity must be confirmed before using a
    // host whose selected backend may have changed during account work.
    identityPending = true;
    clearRecordStore(accountStatus.value);
    setLinkStore({});
    return accountStatus.value;
  }
  if (
    identityPending ||
    (accountStatus.value === "ok" && account.value.id !== previous) ||
    (previous !== "" && accountStatus.value === "missing")
  ) {
    return setHost(active);
  }
  sync(0);
  if (owner !== recordOwner.value) {
    return "conflict";
  }
  const status: Status = refreshRecords();
  if (owner !== recordOwner.value) {
    return "conflict";
  }
  refreshLinks();
  return status;
}
