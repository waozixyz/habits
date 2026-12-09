import { reply } from "../../../../modules/rpc/reply";
import { endpoints } from "../data/endpoints";
import {
  decodeLinkRead,
  decodeLinkReceipt,
  encodeLinkEdit,
  encodeLinkOpen
} from "./wire";
import type { LinkStore } from "./contracts";

// The embedding app supplies its endpoint caller; the original endpoint names
// and request/reply documents pass through unchanged.
export function linkStore(
  call: (endpoint: string, request: string) => string | undefined
): LinkStore {
  return {
    read: () => decodeLinkRead(call(endpoints.links, "{}")),
    edit: (change) => {
      const request = encodeLinkEdit(change);
      return request === undefined
        ? { status: "invalid", revision: "" }
        : decodeLinkReceipt(call(endpoints.editLink, request));
    },
    open: (link) => {
      const request = encodeLinkOpen(link);
      return request === undefined
        ? "invalid"
        : reply(call(endpoints.openLink, request)).status;
    }
  };
}
