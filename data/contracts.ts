import type { Records, Commit } from "./records";
import type { Status } from "./endpoints";

export interface RecordRead {
  status: Status;
  records: Records;
}

export interface RecordReceipt {
  status: Status;
  revision: string;
}

export interface RecordStore {
  read: () => RecordRead;
  commit: (change: Commit) => RecordReceipt;
}

export type Committed = (before: Records, change: Commit) => void;
