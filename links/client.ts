import { signal } from "ziran";
import type { LinkEdit, LinkOpen, Links } from "../data/records";
import type { Status } from "../data/endpoints";
import type { LinkStore, LinkRead } from "./contracts";
import { emptyLinks } from "./sessions";
import { validLinks } from "./wire";

let store: LinkStore = {};
export const links = signal(emptyLinks()),
  linkStatus = signal<Status>("unavailable"),
  linkWriteStatus = signal<Status>("ok"),
  linkNotice = signal(false);
export const linkOwner = signal(0);

export function setLinkStore(value: LinkStore): Status {
  store = value;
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

export function editLink(change: LinkEdit): Status {
  if (linkStatus.value !== "ok" || !store.edit) {
    linkNotice.value = true;
    return "unavailable";
  }
  const result = store.edit(change);
  let status: Status = result.status;
  if (status === "ok" && !result.revision) {
    status = "failed";
  }
  linkWriteStatus.value = status;
  if (status === "ok") {
    if (refreshLinks() !== "ok") {
      linkNotice.value = true;
    }
  }
  return status;
}

export function openLink(value: LinkOpen): Status {
  if (linkStatus.value !== "ok" || !store.open) {
    linkNotice.value = true;
    return "unavailable";
  }
  const status: Status = store.open(value);
  linkWriteStatus.value = status;
  if (status !== "ok") {
    linkNotice.value = true;
  }
  return status;
}
