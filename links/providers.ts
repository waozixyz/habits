import { parseJson } from "ziran";
import type { LinkDay, LinkEdit, LinkOpen, Links, LinkTarget } from "../data/records";
import type { Status } from "../data/endpoints";
import type {
  LinkOpenOperation,
  LinkProvider,
  LinkRead,
  LinkReceipt,
  LinkResult,
  LinkStore
} from "./contracts";
import { validLinkName } from "./contracts";
import { copyObject } from "ziran/json/json";

export const linkCapability = "xyz.waozi.habits.links";
export const linkVersion = 1;

interface Registration {
  provider: LinkProvider;
  revision: string;
}

function matchesProvider(
  base: string,
  registration: Registration,
  revision: string
): boolean {
  const parsed = parseJson(base);
  if (!parsed.ok || !Array.isArray(parsed.value)) {
    return false;
  }
  for (let i = 0; i < parsed.value.length; i++) {
    const entry = parsed.value[i];
    if (
      Array.isArray(entry) &&
      entry.length === 3 &&
      entry[0] === registration.provider.id &&
      entry[1] === registration.revision &&
      entry[2] === revision
    ) {
      return true;
    }
  }
  return false;
}

// Each provider owns its revision and rows. The composite revision names the
// exact provider snapshots that supplied the day list. It is opaque to callers.
export function createLinkRegistry(current: () => boolean, committed: () => void) {
  let providers: Registration[] = [];
  let serial = 0;

  function register(provider: LinkProvider): (() => void) | undefined {
    if (
      !validLinkName(provider.id) ||
      provider.source < 0 ||
      provider.source > 2147483647 ||
      Math.floor(provider.source) !== provider.source
    ) {
      return undefined;
    }
    for (let i = 0; i < providers.length; i++) {
      const installed = providers[i].provider;
      if (
        provider.id === installed.id ||
        (provider.source !== 0 && provider.source === installed.source)
      ) {
        return undefined;
      }
    }
    const revision = String(++serial);
    providers.push({ provider, revision });
    return () => {
      const remaining: Registration[] = [];
      for (let i = 0; i < providers.length; i++) {
        if (providers[i].revision !== revision) {
          remaining.push(providers[i]);
        }
      }
      providers = remaining;
    };
  }

  function snapshots(): LinkRead[] {
    const results: LinkRead[] = [];
    for (let i = 0; i < providers.length; i++) {
      const provider = providers[i].provider;
      const result = provider.read();
      const saved = result.data;
      if (result.status === "ok" && saved !== undefined) {
        let valid = true;
        for (let j = 0; j < saved.targets.length; j++) {
          valid =
            saved.targets[j].source === provider.source &&
            validLinkName(saved.targets[j].id) &&
            (provider.source !== 0 || saved.targets[j].mask === 0) &&
            valid;
        }
        for (let j = 0; j < saved.days.length; j++) {
          valid = saved.days[j].source === provider.source && valid;
        }
        results.push(valid ? result : { status: "failed" });
      } else {
        results.push({ status: result.status === "ok" ? "failed" : result.status });
      }
    }
    return results;
  }

  function combine(results: LinkRead[]): LinkRead {
    const targets: LinkTarget[] = [],
      days: LinkDay[] = [];
    const versions: string[][] = [];
    let available = false,
      failed = false;
    for (let i = 0; i < results.length; i++) {
      const result = results[i];
      const value = result.data;
      if (value === undefined) {
        failed = failed || result.status === "failed";
        continue;
      }
      const registration = providers[i];
      versions.push([registration.provider.id, registration.revision, value.revision]);
      available = true;
      for (let j = 0; j < value.targets.length; j++) {
        const target = copyObject(value.targets[j]) as LinkTarget;
        target.app = registration.provider.id;
        target.openable =
          (registration.provider.open !== undefined ||
            registration.provider.openRemote !== undefined) &&
          target.openable !== false;
        target.editable =
          registration.provider.edit !== undefined && target.editable !== false;
        targets.push(target);
      }
      for (let j = 0; j < value.days.length; j++) {
        const day = copyObject(value.days[j]) as LinkDay;
        day.app = registration.provider.id;
        days.push(day);
      }
    }
    const data: Links = { revision: JSON.stringify(versions), targets, days };
    return available
      ? { status: "ok", data }
      : { status: failed ? "failed" : "unavailable" };
  }

  function read(): LinkRead {
    return current() ? combine(snapshots()) : { status: "unavailable" };
  }

  function edit(change: LinkEdit): LinkReceipt {
    if (!current()) {
      return { status: "unavailable", revision: "" };
    }
    const results = snapshots();
    const combined = combine(results).data;
    if (combined === undefined) {
      return { status: "unavailable", revision: "" };
    }
    if (change.app === undefined && combined.revision !== change.base) {
      return { status: "conflict", revision: combined.revision };
    }
    let owner = -1;
    for (let i = 0; i < results.length; i++) {
      const data = results[i].data;
      if (
        data === undefined ||
        (change.app !== undefined && providers[i].provider.id !== change.app) ||
        (change.source !== undefined && providers[i].provider.source !== change.source)
      ) {
        continue;
      }
      for (let j = 0; j < data.days.length; j++) {
        if (data.days[j].id === change.session_id) {
          if (owner !== -1) {
            return { status: "conflict", revision: combined.revision };
          }
          owner = i;
        }
      }
    }
    const provider = owner < 0 ? undefined : providers[owner].provider;
    const data = owner < 0 ? undefined : results[owner].data;
    const apply = provider === undefined ? undefined : provider.edit;
    if (apply === undefined || data === undefined) {
      return { status: "unavailable", revision: combined.revision };
    }
    // A named edit uses the registration and data revision of its provider.
    // Other providers can refresh independently while the editor is open.
    if (
      change.app !== undefined &&
      !matchesProvider(change.base, providers[owner], data.revision)
    ) {
      return { status: "conflict", revision: combined.revision };
    }
    const response = apply({
      base: data.revision,
      id: change.id,
      session_id: change.session_id,
      rounds: change.rounds,
      deleted: change.deleted
    });
    function finish(receipt: LinkResult): LinkResult {
      if (receipt.status === "ok") {
        committed();
      }
      return receipt;
    }
    const poll = response.poll;
    return poll === undefined
      ? finish(response)
      : {
          status: "unavailable",
          revision: "",
          poll: () => {
            if (!current()) {
              return { status: "unavailable", revision: "" };
            }
            const settled = poll();
            return settled === undefined ? undefined : finish(settled);
          }
        };
  }

  function open(link: LinkOpen): Status | LinkOpenOperation {
    if (!current()) {
      return "unavailable";
    }
    for (let i = 0; i < providers.length; i++) {
      const provider = providers[i].provider;
      if (
        provider.source === link.source &&
        (link.app === undefined ? link.source !== 0 : provider.id === link.app)
      ) {
        if (provider.openRemote !== undefined) {
          return provider.openRemote(link);
        }
        if (provider.open !== undefined) {
          return provider.open(link);
        }
      }
    }
    return "unavailable";
  }

  const store: LinkStore = { read, edit, open };
  return { register, store };
}
