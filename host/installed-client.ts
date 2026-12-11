import { parseJson } from "ziran";
import { invokeInstalledContract, listInstalledApps } from "ziran/app/installed";
import type { InstalledApi, InstalledInvocation } from "ziran/app/installed";
import { isObject } from "ziran/json/json";
import { sha256 } from "ziran/crypto/sha256";
import { reply } from "ziran/rpc/reply";
import { now } from "ziran/time/time";
import { localHabitsScope, validLegacyUser } from "../imports/breeze-contract";
import type { LegacyHabitsScope } from "../imports/breeze-contract";
import type { DocumentWrite } from "ziran/storage/documents";
import type { RecordRead, RecordReceipt } from "../data/contracts";
import type { Commit } from "../data/records";
import { endpoints } from "../data/endpoints";
import { emptyRecords, encodeCommit } from "../data/wire";
import type { InstalledLinks } from "../links/installed";
import type { LinkStore } from "../links/contracts";
import { installedLinks } from "../links/installed";
import { createLinkRegistry } from "../links/providers";
import type { AccountRead, HabitsHost, ProfileHost, SyncRead } from "./contracts";
import {
  habitsRecordsCapability,
  habitsRecordsVersion,
  recordCommitResult,
  recordsRequestProof
} from "./installed-protocol";
import { decodeAccount, decodeReceipt, decodeRecordsRead, decodeSync } from "./wire";

export interface InstalledHabitsScope extends LegacyHabitsScope {
  sign?: (message: string) => string | undefined;
}

interface Access {
  scope: LegacyHabitsScope;
  app: InstalledApi | undefined;
  account: AccountRead;
  records: RecordRead;
  sync: SyncRead;
  accountRequest?: InstalledInvocation;
  readRequest?: InstalledInvocation;
  syncRequest?: InstalledInvocation;
  readText: string;
  readRevision: string;
  nextRead: number;
  syncRequested: boolean;
  links?: InstalledLinks;
  linksChanged: boolean;
}

const refreshInterval = 2000,
  receiptTimeout = 30;

function matches(
  scope: LegacyHabitsScope,
  signer: InstalledHabitsScope | undefined
): boolean {
  return (
    signer !== undefined &&
    signer.owner === scope.owner &&
    signer.node === scope.node &&
    signer.localUser === scope.localUser
  );
}

/** Live view state backed by the current Habits installation. */
export function connectInstalledServices(
  selected: () => InstalledHabitsScope | undefined,
  profile?: ProfileHost
) {
  let active: Access | undefined;

  function available(): Access | undefined {
    const held = active;
    return held !== undefined && matches(held.scope, selected()) ? held : undefined;
  }

  function request(
    state: Access,
    endpoint: string,
    payload: string
  ): InstalledInvocation | undefined {
    const app = state.app,
      signer = selected();
    const scope = state.scope;
    if (app === undefined || signer === undefined || !matches(scope, signer)) {
      return undefined;
    }
    let envelope: string;
    if (scope.localUser !== undefined) {
      envelope = JSON.stringify({ scope, endpoint, request: payload });
    } else {
      const issued = Math.floor(now());
      const sign = signer.sign;
      const signature =
        sign === undefined
          ? undefined
          : sign(recordsRequestProof(scope, endpoint, payload, issued));
      if (signature === undefined) {
        return undefined;
      }
      envelope = JSON.stringify({
        scope,
        endpoint,
        request: payload,
        issued,
        signature
      });
    }
    return invokeInstalledContract(
      app,
      habitsRecordsCapability,
      habitsRecordsVersion,
      envelope
    );
  }

  function installation(): InstalledApi | undefined {
    const apps = listInstalledApps(habitsRecordsCapability, habitsRecordsVersion);
    if (apps !== undefined) {
      for (let i = 0; i < apps.length; i++) {
        if (apps[i].id === "habits") {
          return apps[i];
        }
      }
    }
    return undefined;
  }

  function recordRequest(state: Access, offset: number) {
    const revision =
      offset === 0 && state.records.status === "ok"
        ? state.records.records.revision
        : state.readRevision;
    state.readRequest = request(
      state,
      endpoints.read,
      JSON.stringify({ offset, revision })
    );
  }

  function readReply(state: Access, text: string | undefined) {
    const response = reply(text);
    const data = response.data;
    if (
      response.status === "ok" &&
      isObject(data) &&
      data.unchanged === true &&
      state.readText === "" &&
      state.records.status === "ok" &&
      data.revision === state.records.records.revision
    ) {
      return;
    }
    if (
      response.status !== "ok" ||
      !isObject(data) ||
      typeof data.revision !== "string" ||
      typeof data.chunk !== "string" ||
      typeof data.next !== "number" ||
      (state.readRevision !== "" && data.revision !== state.readRevision)
    ) {
      state.records = {
        status: response.status === "ok" ? "failed" : response.status,
        records: emptyRecords("")
      };
      return;
    }
    state.readRevision = data.revision;
    state.readText += data.chunk;
    if (data.next === 0) {
      const records = parseJson(state.readText);
      state.readText = "";
      const next: RecordRead = records.ok
        ? decodeRecordsRead(JSON.stringify({ status: "ok", data: records.value }))
        : { status: "failed", records: emptyRecords("") };
      state.records =
        next.status === "ok" && next.records.revision === state.readRevision
          ? next
          : { status: "failed", records: emptyRecords("") };
    } else if (data.chunk !== "" && data.next === state.readText.length) {
      recordRequest(state, data.next);
    } else {
      state.records = { status: "failed", records: emptyRecords("") };
    }
  }

  function applyAccount(state: Access, text: string | undefined) {
    const account = decodeAccount(text);
    const identity = account.account;
    const expected =
      state.scope.localUser === undefined
        ? state.scope
        : localHabitsScope(state.scope.localUser);
    const next: AccountRead =
      account.status === "ok" &&
      identity !== undefined &&
      identity.id === expected.owner &&
      identity.node === expected.node
        ? account
        : { status: "unavailable" };
    const nextIdentity = next.account,
      earlier = state.account.account;
    if (
      next.status !== state.account.status ||
      (nextIdentity !== undefined &&
        earlier !== undefined &&
        nextIdentity.name !== earlier.name)
    ) {
      state.account = next;
    }
    if (state.account.status === "ok") {
      state.readRevision = "";
      state.readText = "";
      recordRequest(state, 0);
      if (state.links !== undefined) {
        state.links.refresh();
      }
      if (
        state.scope.localUser === undefined &&
        state.syncRequest === undefined &&
        !state.syncRequested
      ) {
        state.syncRequest = request(state, endpoints.sync, '{"operation":0}');
      }
    } else {
      if (state.links !== undefined) {
        state.links.release();
      }
      if (state.records.status !== "unavailable") {
        state.records = { status: "unavailable", records: emptyRecords("") };
      }
      if (state.sync.status !== "unavailable") {
        state.sync = { status: "unavailable" };
      }
    }
  }

  function release(state: Access | undefined) {
    if (state !== undefined && state.links !== undefined) {
      state.links.release();
    }
  }

  function frame(time: number): boolean {
    const previous = active;
    const selection = selected();
    if (
      selection === undefined ||
      (selection.localUser === undefined
        ? !selection.owner || !selection.node || selection.sign === undefined
        : selection.owner !== "" ||
          selection.node !== "" ||
          !validLegacyUser(selection.localUser))
    ) {
      release(previous);
      active = undefined;
      return previous !== undefined;
    }
    if (previous === undefined || !matches(previous.scope, selection)) {
      release(previous);
      const state: Access = {
        scope: {
          owner: selection.owner,
          node: selection.node,
          localUser: selection.localUser
        },
        app: undefined,
        account: { status: "unavailable" },
        records: { status: "unavailable", records: emptyRecords("") },
        sync: { status: "unavailable" },
        readText: "",
        readRevision: "",
        nextRead: 0,
        syncRequested: false,
        linksChanged: false
      };
      active = state;
      if (selection.localUser === undefined) {
        const links = createLinkRegistry(
          () => available() === state && state.account.status === "ok",
          () => {
            state.linksChanged = true;
          }
        );
        state.links = installedLinks(links, state.scope);
      }
    }
    const state = active!;
    const previousAccount = state.account,
      previousRecords = state.records,
      previousSync = state.sync;
    if (
      time >= state.nextRead &&
      state.accountRequest === undefined &&
      state.readRequest === undefined
    ) {
      state.nextRead = time + refreshInterval;
      state.app = installation();
      state.accountRequest = request(state, endpoints.account, "{}");
      if (state.accountRequest === undefined) {
        applyAccount(state, undefined);
      }
    }
    if (state.accountRequest !== undefined) {
      const result = state.accountRequest.poll();
      if (result.state !== "pending") {
        state.accountRequest = undefined;
        applyAccount(state, result.reply);
      }
    }
    if (state.readRequest !== undefined) {
      const result = state.readRequest.poll();
      if (result.state !== "pending") {
        state.readRequest = undefined;
        readReply(state, result.reply);
      }
    }
    if (state.syncRequest !== undefined) {
      const result = state.syncRequest.poll();
      if (result.state !== "pending") {
        state.syncRequest = undefined;
        const next = decodeSync(result.reply);
        const before = state.sync.data,
          data = next.data;
        if (
          next.status !== state.sync.status ||
          (before !== undefined &&
            data !== undefined &&
            (data.revision !== before.revision || data.pending !== before.pending))
        ) {
          state.sync = next;
        }
      }
    }
    if (state.syncRequested && state.syncRequest === undefined) {
      state.syncRequested = false;
      state.syncRequest = request(state, endpoints.sync, '{"operation":1}');
    }
    const linksChanged =
      (state.links !== undefined && state.links.frame()) || state.linksChanged;
    state.linksChanged = false;
    return (
      previous !== state ||
      previousAccount !== state.account ||
      previousRecords !== state.records ||
      previousSync !== state.sync ||
      linksChanged
    );
  }

  function commit(change: Commit): RecordReceipt {
    const state = available();
    const payload = encodeCommit(change);
    let invocation =
      state === undefined ? undefined : request(state, endpoints.commit, payload);
    if (state === undefined || invocation === undefined) {
      return { status: "unavailable", revision: "" };
    }
    const held = state;
    const revision = sha256(payload);
    const query = JSON.stringify({ id: change.id, revision });
    const deadline = now() + receiptTimeout;
    let receipt: RecordReceipt | undefined;
    let nextPoll = 0;
    let recovering = false;
    function poll() {
      if (receipt !== undefined) {
        return;
      }
      if (available() !== held) {
        receipt = { status: "conflict", revision: "" };
        return;
      }
      const time = now();
      if (time >= deadline) {
        receipt = { status: "failed", revision: "" };
        held.nextRead = 0;
        return;
      }
      if (invocation === undefined) {
        if (time < nextPoll) {
          return;
        }
        invocation = request(held, recordCommitResult, query);
      }
      const result = invocation === undefined ? undefined : invocation.poll();
      if (result !== undefined && result.state === "pending") {
        return;
      }
      const text = result === undefined ? undefined : result.reply;
      const decoded = parseJson(text ?? "");
      const status =
        decoded.ok && isObject(decoded.value) ? decoded.value.status : undefined;
      if (
        result === undefined ||
        result.state !== "done" ||
        text === undefined ||
        status === "pending" ||
        (recovering && (status === "missing" || status === "unavailable"))
      ) {
        invocation = undefined;
        recovering = true;
        nextPoll = time + 0.25;
        return;
      }
      receipt = decodeReceipt(text);
      if (receipt.status === "ok" && receipt.revision !== revision) {
        receipt = { status: "failed", revision: "" };
      }
      if (receipt.status === "ok" || receipt.status === "conflict") {
        held.nextRead = 0;
      }
    }
    const write: DocumentWrite = {
      done: () => {
        poll();
        return receipt !== undefined && receipt.status === "ok";
      },
      conflict: () => {
        poll();
        return receipt !== undefined && receipt.status === "conflict";
      },
      failed: () => {
        poll();
        return (
          receipt !== undefined &&
          receipt.status !== "ok" &&
          receipt.status !== "conflict"
        );
      }
    };
    return { status: "ok", revision: "", write };
  }

  function linkStore(): LinkStore | undefined {
    const state = available();
    return state === undefined || state.links === undefined
      ? undefined
      : state.links.store;
  }

  const host: HabitsHost = {
    records: {
      read: () => {
        const state = available();
        return state === undefined
          ? { status: "unavailable", records: emptyRecords("") }
          : state.records;
      },
      commit
    },
    links: {
      read: () => {
        const store = linkStore();
        return store === undefined || store.read === undefined
          ? { status: "unavailable" }
          : store.read();
      },
      edit: (change) => {
        const store = linkStore();
        return store === undefined || store.edit === undefined
          ? { status: "unavailable", revision: "" }
          : store.edit(change);
      },
      open: (value) => {
        const store = linkStore();
        return store === undefined || store.open === undefined
          ? "unavailable"
          : store.open(value);
      }
    },
    account: () => {
      const state = available();
      return state === undefined ? { status: "unavailable" } : state.account;
    },
    profile,
    sync: (operation) => {
      const state = available();
      if (state === undefined || state.scope.localUser !== undefined) {
        return { status: "unavailable" };
      }
      if (operation === 1) {
        state.syncRequested = true;
      }
      return state.sync;
    }
  };
  return { host, frame };
}
