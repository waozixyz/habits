import { signal } from "ziran";
import {
  checkedStore,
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
import type {
  HabitsHost,
  HostAccount,
  SyncState,
  AccountRead,
  SyncRead
} from "./contracts";
import type { Status } from "../data/endpoints";
import type { PictureChoice } from "waozi/entity/profile";
import { pictureFromHost } from "waozi/entity/profile";

let host: HabitsHost | undefined,
  hostOwner = 0,
  localRecords = false,
  accountReported = false,
  nodeReported = false,
  boundScope: string | undefined;
export const account = signal<HostAccount>({ id: "", name: "" }),
  accountStatus = signal<Status>("unavailable"),
  entityStatus = signal<Status>("unavailable");
export const syncState = signal<SyncState>({ pending: false, revision: "" }),
  syncStatus = signal<Status>("unavailable");

export const hosted = signal(false),
  hostPicture = signal<PictureChoice | undefined>(undefined),
  profileProblem = signal("");

export function ownsHost(value: HabitsHost): boolean {
  return host === value;
}

function current(generation: number, owner: number): boolean {
  return generation === hostOwner && owner === recordOwner.value;
}

function refreshProfile(
  active: HabitsHost,
  generation: number,
  owner: number,
  status: Status
): Status {
  if (!current(generation, owner)) {
    return "conflict";
  }
  const picture = active.profile ? active.profile.picture() : undefined;
  if (!current(generation, owner)) {
    return "conflict";
  }
  hostPicture.value = pictureFromHost(picture);
  return status;
}

export function openHostProfile(): boolean {
  const active = host,
    generation = hostOwner,
    owner = recordOwner.value;
  if (!active || !active.profile) {
    profileProblem.value = "entity_unavailable";
    return false;
  }
  const result = active.profile.open();
  if (!current(generation, owner)) {
    return false;
  }
  profileProblem.value =
    result === "queued"
      ? ""
      : result === undefined || result === "unavailable"
        ? "entity_unavailable"
        : "entity_open_failed";
  return result === "queued";
}

function refreshAccount(
  active: HabitsHost,
  generation: number,
  owner: number
): Status {
  const result: AccountRead | undefined = active.account
    ? active.account()
    : undefined;
  if (!current(generation, owner)) {
    return "conflict";
  }
  if (result !== undefined) {
    accountReported = true;
  }
  let status: Status = result === undefined ? "unavailable" : result.status,
    next: HostAccount = { id: "", name: "" };
  if (result !== undefined && status === "ok") {
    const copy = JSON.parse(JSON.stringify(result.account || {})) as unknown;
    if (validate(copy, "account")) {
      const selected = copy as HostAccount;
      const node = selected.node;
      if (typeof node === "string" && node.length > 0) {
        nodeReported = true;
        next = selected;
      } else if (node === undefined && !nodeReported) {
        next = selected;
      } else {
        status = "failed";
      }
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
      const data = result.data!;
      const progress = data.progress;
      next = {
        pending: data.pending,
        revision: data.revision,
        progress:
          typeof progress === "number" && progress >= 0 && progress <= 100
            ? progress
            : undefined
      };
    } else {
      status = "failed";
    }
  }
  syncState.value = next;
  syncStatus.value = status;
  return status;
}

function resetScopedStatus() {
  hostPicture.value = undefined;
  profileProblem.value = "";
  entityStatus.value = "unavailable";
  syncState.value = { pending: false, revision: "" };
  syncStatus.value = "unavailable";
}

function clearScope(status: Status) {
  boundScope = undefined;
  resetScopedStatus();
  clearRecordStore(status);
  setLinkStore({});
}

function bindScope(
  value: HabitsHost,
  generation: number,
  identity: string
): Status {
  boundScope = identity;
  resetScopedStatus();
  setLinkStore({});
  const owner = recordOwner.value + 1;
  const records = {
    ...value.records,
    accountScoped: accountStatus.value === "ok" || value.records.accountScoped === true
  };
  // The embedded store validates decoded documents and merged rows before
  // publishing them. Keep its immutable snapshots so check-ins retain the
  // identity of unchanged rows and the metadata for the edited day.
  const status: Status = setRecordStore(
    localRecords ? records : checkedStore(records),
    (before, change) => {
      if (!current(generation, owner)) {
        return;
      }
      // An embedded host without an event sink has no award messages to
      // deliver. Avoid scanning every saved day to construct discarded events.
      if (value.entity !== undefined) {
        const events = recordEvents(before, change.records);
        if (events.length) {
          const delivered = value.entity(events);
          if (current(generation, owner)) entityStatus.value = delivered;
        }
      }
      if (current(generation, owner)) {
        sync(1);
      }
    }
  );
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

export function setHost(value: HabitsHost, usesLocalRecords = false): Status {
  host = value;
  localRecords = usesLocalRecords;
  hosted.value = true;
  hostOwner++;
  accountReported = false;
  nodeReported = false;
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
    if (boundScope !== undefined || readStatus.value !== identity) {
      clearScope(identity);
    }
    return identity;
  }
  const selected = account.value;
  const next =
    identity === "ok"
      ? "account:" + JSON.stringify([selected.id, selected.node ?? ""])
      : identity;
  if (boundScope !== next) {
    const status: Status = bindScope(active, generation, next);
    return refreshProfile(active, generation, owner + 1, status);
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
  return refreshProfile(active, generation, owner, readStatus.value);
}
