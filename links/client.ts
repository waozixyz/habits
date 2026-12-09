import { signal } from "ziran";
import type { LinkEdit, LinkOpen, Links } from "../data/records";
import type { Status } from "../data/endpoints";
import type { LinkStore, LinkRead, LinkResult } from "./contracts";
import { emptyLinks } from "./sessions";
import { validLinks } from "./wire";

let store: LinkStore = {};
let waiting: (() => boolean) | undefined;
export const links = signal(emptyLinks()),
  linkStatus = signal<Status>("unavailable"),
  linkWriteStatus = signal<Status | "pending">("ok"),
  linkNotice = signal(false);
export const linkOwner = signal(0);

export function setLinkStore(value: LinkStore): Status {
  store = value;
  waiting = undefined;
  links.value = emptyLinks();
  linkStatus.value = "unavailable";
  linkOwner.value++;
  linkNotice.value = false;
  linkWriteStatus.value = "ok";
  return refreshLinks();
}

export function refreshLinks(): Status {
  const result: LinkRead = store.read ? store.read() : { status: "unavailable" };
  let next = emptyLinks();
  let status: Status = result.status;
  if (status === "ok" && result.data !== undefined) {
    // Snapshot before validating: normalization must not mutate host-owned data.
    const copy = JSON.parse(JSON.stringify(result.data)) as unknown;
    if (validLinks(copy)) {
      next = copy;
    } else {
      status = "failed";
    }
  } else if (status === "ok") {
    status = "failed";
  }
  if (links.value.revision !== next.revision || linkStatus.value !== status) {
    links.value = next;
    linkStatus.value = status;
  }
  return status;
}

export function settleLinks(): boolean {
  const active = waiting;
  if (active === undefined || !active()) {
    return false;
  }
  if (active === waiting) {
    waiting = undefined;
  }
  return true;
}

export function editLink(
  change: LinkEdit,
  onDone: (status: Status) => void
): Status | "pending" {
  if (waiting !== undefined) {
    return "pending";
  }
  if (linkStatus.value !== "ok" || !store.edit) {
    linkNotice.value = true;
    return "unavailable";
  }
  const result = store.edit(change);
  function finish(receipt: LinkResult): Status {
    let status: Status = receipt.status;
    if (status === "ok" && !receipt.revision) {
      status = "failed";
    }
    linkWriteStatus.value = status;
    if (status === "ok") {
      refreshLinks();
    }
    onDone(status);
    return status;
  }
  const poll = result.poll;
  if (poll === undefined) {
    return finish(result);
  }
  waiting = () => {
    const settled = poll();
    if (settled === undefined) {
      return false;
    }
    finish(settled as LinkResult);
    return true;
  };
  linkWriteStatus.value = "pending";
  return "pending";
}

export function openLink(value: LinkOpen): Status | "pending" {
  if (waiting !== undefined) {
    return "pending";
  }
  if (linkStatus.value !== "ok" || !store.open) {
    linkNotice.value = true;
    return "unavailable";
  }
  function finish(status: Status): Status {
    linkWriteStatus.value = status;
    if (status !== "ok") {
      linkNotice.value = true;
    }
    return status;
  }
  const action = store.open(value);
  if (typeof action === "string") {
    return finish(action);
  }
  const immediate = action.poll();
  if (immediate !== undefined) {
    return finish(immediate as Status);
  }
  waiting = () => {
    const settled = action.poll();
    if (settled === undefined) {
      return false;
    }
    finish(settled as Status);
    return true;
  };
  linkWriteStatus.value = "pending";
  return "pending";
}
