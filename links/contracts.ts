import type { Status } from "ziran/rpc/reply";

// Version 1 wire contract between Habits and installed link providers.
export const linkEndpoints = {
  describeLinks: "habits.v1.links.describe",
  links: "habits.v1.links.read",
  editLink: "habits.v1.links.edit",
  editLinkResult: "habits.v1.links.edit-result",
  openLink: "habits.v1.links.open"
};

export type LinkView = "open" | "rounds" | "duration" | "repetitions";

export interface LinkTarget {
  [field: string]: unknown;
  source: number;
  app?: string;
  id: string;
  activity: number;
  mask: number;
  name: string;
  name_key: string;
  icon: number;
  view?: LinkView;
  exclusive?: boolean;
  editable?: boolean;
  openable?: boolean;
}

export interface LinkDetails {
  [field: string]: unknown;
  version: number;
  duration_seconds: number;
  repetitions: number;
  start_seconds: number;
  end_seconds: number;
  cycles: number;
  item: string;
  title: string;
}

export interface LinkDay {
  [field: string]: unknown;
  source: number;
  app?: string;
  id: string;
  activity: number;
  local_date: number;
  started_at: number;
  updated_at: number;
  mood: number;
  rounds: number[];
  details: LinkDetails;
}

export interface Links {
  [field: string]: unknown;
  revision: string;
  targets: LinkTarget[];
  days: LinkDay[];
}

export interface LinkEdit {
  [field: string]: unknown;
  base: string;
  id: string;
  session_id: string;
  source?: number;
  app?: string;
  rounds: number[];
  deleted: boolean;
}

export interface LinkOpen {
  [field: string]: unknown;
  source: number;
  app?: string;
  id: string;
  local_date: number;
}

export interface SyncState {
  [field: string]: unknown;
  pending: boolean;
  revision: string;
}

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

export interface LinkProvider {
  id: string;
  source: number;
  read: () => LinkRead;
  edit?: (change: LinkEdit) => LinkReceipt;
  open?: (link: LinkOpen) => Status;
  openRemote?: (link: LinkOpen) => LinkOpenOperation;
}

export function validLinkName(value: string): boolean {
  if (value.length < 1 || value.length > 64) {
    return false;
  }
  for (let i = 0; i < value.length; i++) {
    const c = value.charCodeAt(i);
    if (
      !(c >= 97 && c <= 122) &&
      !(c >= 48 && c <= 57) &&
      c !== 45 &&
      c !== 46 &&
      c !== 95
    ) {
      return false;
    }
  }
  return true;
}
