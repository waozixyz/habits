import { reply } from "../../../../modules/rpc/reply";
import { endpoints } from "../data/endpoints";
import { encodeCommit, validate } from "../data/wire";
import { linkStore } from "../links/transport";
import {
  decodeRecordsRead,
  decodeReceipt,
  decodeAccount,
  decodeSync,
  encodeEvents
} from "./wire";
import type { HabitsHost } from "./contracts";

export function connectServices(
  call: (endpoint: string, request: string) => string | undefined
): HabitsHost {
  return {
    records: {
      read: () => decodeRecordsRead(call(endpoints.read, "{}")),
      commit: (change) => {
        if (!change.base || !change.id || !validate(change.records, "rows")) {
          return { status: "invalid", revision: "" };
        }
        return decodeReceipt(call(endpoints.commit, encodeCommit(change)));
      }
    },
    links: linkStore(call),
    profile: {
      picture: () => call("entity.profile", "picture"),
      open: () => call("entity.profile", "open")
    },
    account: () => {
      const response = call(endpoints.account, "{}");
      return response === undefined ? undefined : decodeAccount(response);
    },
    entity: (events) => {
      const request = encodeEvents(events);
      return request === undefined
        ? "invalid"
        : reply(call(endpoints.events, request)).status;
    },
    sync: (operation) =>
      operation === 0 || operation === 1
        ? decodeSync(call(endpoints.sync, JSON.stringify({ operation })))
        : { status: "invalid" }
  };
}
