import type { Links, LinkEdit, LinkOpen } from "../data/records";
import type { Status } from "../data/endpoints";

export interface LinkRead {
  status: Status;
  data?: Links;
}

export interface LinkResult {
  status: Status;
  revision: string;
}

export interface LinkReceipt extends LinkResult {
  poll?: () => LinkResult | undefined;
}

export interface LinkOpenOperation {
  poll: () => Status | undefined;
}
// A host owns linked data and its revision. No linked sessions are stored in
// Habits' records document, and an absent operation remains unavailable.
export interface LinkStore {
  read?: () => LinkRead;
  edit?: (change: LinkEdit) => LinkReceipt;
  open?: (link: LinkOpen) => Status | LinkOpenOperation;
}
