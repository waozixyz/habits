import type { Records, Commit } from "./records";
import type { Status } from "./endpoints";
import type { DocumentWrite } from "ziran/storage/documents";

export interface RecordRead {
  status: Status;
  records: Records;
}

export interface RecordReceipt {
  status: Status;
  revision: string;
  // Present when the change was accepted but is not durable yet. Success is
  // surfaced only after the write settles, so callers must keep polling.
  write?: DocumentWrite;
  // The accepted local change can be shown before its durable receipt arrives.
  preview?: Records;
  // Local overview taps can publish a validated preview before serializing
  // a large snapshot. The submitter captures the exact store and CAS version.
  submit?: () => RecordReceipt;
  // Finish submitting a staged edit before this owner stops polling.
  handoff?: () => void;
}

export interface RecordStore {
  accountScoped?: boolean;
  read: () => RecordRead;
  commit: (change: Commit, previewDay?: boolean) => RecordReceipt;
}

export type Committed = (before: Records, change: Commit) => void;
