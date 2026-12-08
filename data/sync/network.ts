import { randomId } from "ziran";
import { decodeHex, isHex } from "../../../../../modules/bytes/hex";
import {
  generate as generateDevice,
  publicKey as devicePublicKey,
  sign as signDevice
} from "../../../../../modules/ed25519/keys";
import {
  generate,
  publicKey,
  sign as signAccount,
  verify
} from "../../../../../modules/mldsa44/keys";
import { accountSigner } from "../../../../../modules/mesh/keys";
import type { AccountKeys } from "../../../../../modules/mesh/keys";
import { createDevice, readDeviceSeed } from "../../../../../modules/mesh/device";
import type { DeviceIdentity } from "../../../../../modules/mesh/device";
import { login } from "../../../../../modules/mesh/http";
import type { BoundSession, LoginResult } from "../../../../../modules/mesh/login";
import { records } from "../../../../../modules/mesh/records-http";
import type {
  RecordOperation,
  RegistrationHint
} from "../../../../../modules/mesh/records";
import { sessionValid } from "../../../../../modules/mesh/session";
import type { DocumentStorage } from "../../../../../modules/storage/documents";
import type { AccountSyncStore } from "../account";
import type { Exchange } from "./exchange";
import { recordKey } from "./encryption";
import { openPage, sealRequest } from "./protocol";
import { now } from "../../../../../modules/time/time";

const application = "inbe";
const deviceKeys = {
  generate: generateDevice,
  publicKey: devicePublicKey,
  sign: signDevice
};
const accountKeys = { generate, publicKey, sign: signAccount, verify };

interface LoginOperation {
  poll: () => LoginResult;
  cancel: () => LoginResult;
}

export interface AccountSync {
  frame: () => void;
  request: () => void;
  stop: () => void;
}

function clientIdentity(storage: DocumentStorage): string | undefined {
  const result = storage.read("client.id");
  if (!result.ok) {
    return undefined;
  }
  if (!result.missing) {
    return isHex(result.text, 32) ? result.text : undefined;
  }
  const client = randomId();
  return isHex(client, 32) && storage.write("client.id", client) ? client : undefined;
}

function deviceIdentity(storage: DocumentStorage): DeviceIdentity | undefined {
  const result = storage.read("device.key");
  if (!result.ok) {
    return undefined;
  }
  const opened = result.missing
    ? createDevice(deviceKeys)
    : readDeviceSeed(result.text, deviceKeys);
  if (!opened.ok) {
    return undefined;
  }
  if (result.missing) {
    const seed = opened.identity.exportSeed();
    if (seed === undefined || !storage.write("device.key", seed)) {
      opened.identity.release();
      return undefined;
    }
  }
  return opened.identity;
}

function nonce(): number[] | undefined {
  const entropy = randomId();
  return isHex(entropy, 32) ? decodeHex(entropy.slice(0, 24)) : undefined;
}

function clear(bytes: number[]) {
  for (let i = 0; i < bytes.length; i++) {
    bytes[i] = 0;
  }
}

function encryptionKey(keys: AccountKeys): number[] | undefined {
  const secret = decodeHex(keys.privateKey);
  if (secret === undefined) {
    return undefined;
  }
  const key = recordKey(secret);
  clear(secret);
  return key;
}

export function accountSync(
  origin: string,
  keys: AccountKeys,
  storage: DocumentStorage,
  store: AccountSyncStore,
  current: () => boolean,
  change: (failed: boolean, refreshed: boolean) => void
): AccountSync {
  let client: string | undefined, device: DeviceIdentity | undefined;
  let key = encryptionKey(keys),
    sign = accountSigner(keys, accountKeys);
  const accountId = keys.accountId,
    publicKey = keys.publicKey;
  let authenticating: LoginOperation | undefined;
  let session: BoundSession | undefined, registered: RegistrationHint | undefined;
  let exchange: Exchange | undefined, operation: RecordOperation | undefined;
  let cursor = "",
    nextRun = 0,
    uploading = false,
    stopped = false;
  let requested = false;

  function cancel() {
    if (authenticating !== undefined) {
      authenticating.cancel();
    }
    if (operation !== undefined) {
      operation.cancel();
    }
    authenticating = undefined;
    operation = undefined;
    exchange = undefined;
  }

  function stop() {
    cancel();
    stopped = true;
    if (device !== undefined) {
      device.release();
    }
    session = undefined;
    registered = undefined;
    if (key !== undefined) {
      clear(key);
    }
    key = undefined;
    sign = () => undefined;
  }

  function retry(at: number) {
    cancel();
    uploading = false;
    nextRun = at + 5000;
    change(true, false);
  }

  function sendPage(at: number) {
    if (
      exchange === undefined ||
      client === undefined ||
      session === undefined ||
      device === undefined ||
      key === undefined
    ) {
      retry(at);
      return;
    }
    const request = exchange.request();
    const body = sealRequest(request, accountId, client, key, nonce);
    if (body === undefined) {
      retry(at);
      return;
    }
    cursor = request.cursor;
    operation = records({
      origin,
      account: { accountId, clientId: client },
      appId: application,
      session,
      device: device.device,
      sign,
      now,
      random: () => randomId() + randomId(),
      body,
      registered
    });
  }

  function start(at: number) {
    if (client === undefined) {
      client = clientIdentity(storage);
    }
    if (device === undefined) {
      device = deviceIdentity(storage);
    }
    if (client === undefined || device === undefined || key === undefined) {
      retry(at);
      return;
    }
    if (session === undefined || !sessionValid(session.value, now())) {
      session = undefined;
      registered = undefined;
      authenticating = login({
        origin,
        identity: { accountId, publicKey, clientId: client, restore: false },
        sign,
        now
      });
      return;
    }
    const pending = store.startSync(uploading);
    exchange = pending.exchange;
    requested = false;
    sendPage(at);
  }

  function pollPage(at: number) {
    if (operation === undefined || exchange === undefined || key === undefined) {
      retry(at);
      return;
    }
    const reply = operation.poll();
    if (reply.state === "pending") {
      return;
    }
    if (reply.state !== "ready" || reply.status !== 200) {
      if (reply.state === "error" && reply.code === 7) {
        session = undefined;
        registered = undefined;
      }
      retry(at);
      return;
    }
    registered = reply.registration ?? undefined;
    const page = openPage(reply.body, key);
    if (page === undefined || exchange.stage(cursor, page) !== "ok") {
      retry(at);
      return;
    }
    if (page.cursor !== "") {
      sendPage(at);
      return;
    }
    if (exchange.finish() !== "ok") {
      retry(at);
      return;
    }
    cancel();
    const pending = store.uploads(1);
    if (pending.status !== "ok") {
      retry(at);
      return;
    }
    uploading = pending.writes.length !== 0;
    nextRun = uploading || requested ? at : at + 15000;
    change(false, true);
  }

  function frame() {
    if (stopped) {
      return;
    }
    if (!current()) {
      stop();
      return;
    }
    const at = Date.now();
    if (authenticating !== undefined) {
      const reply = authenticating.poll();
      if (reply.state === "ready") {
        session = reply.session;
        authenticating = undefined;
        start(at);
      } else if (reply.state !== "pending") {
        retry(at);
      }
    } else if (operation !== undefined) {
      pollPage(at);
    } else if (at >= nextRun) {
      start(at);
    }
  }

  function request() {
    requested = true;
    if (authenticating === undefined && operation === undefined) {
      nextRun = 0;
    }
  }

  return { frame, request, stop };
}
