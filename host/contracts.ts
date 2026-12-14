import type { Account, EntityEvent } from "../data/records";
import type { RecordStore } from "../data/contracts";
import type { LinkStore } from "../links/contracts";
import type { Status } from "../data/endpoints";

export interface HostAccount extends Account {
  // A scoped host reports the exact node used to open its account stores.
  node?: string;
}

export interface AccountRead {
  status: Status;
  account?: HostAccount;
}

export interface SyncState {
  progress?: number;
  pending: boolean;
  revision: string;
}

export interface SyncRead {
  status: Status;
  data?: SyncState;
}

export interface ProfileHost {
  picture: () => string | undefined;
  open: () => string | undefined;
}

export interface HabitsHost {
  records: RecordStore;
  links?: LinkStore;
  profile?: ProfileHost;
  // An omitted endpoint has no identity contract. A host with an account
  // endpoint reports "missing" when it has explicitly selected guest records.
  account?: () => AccountRead | undefined;
  entity?: (events: EntityEvent[]) => Status;
  sync?: (operation: number) => SyncRead;
}
