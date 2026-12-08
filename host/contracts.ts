import type { Account, EntityEvent } from "../data/records";
import type { RecordStore } from "../data/contracts";
import type { LinkStore } from "../links/contracts";
import type { Status } from "../data/endpoints";

export interface AccountRead {
  status: Status;
  account?: Account;
}

export interface SyncState {
  pending: boolean;
  revision: string;
}

export interface SyncRead {
  status: Status;
  data?: SyncState;
}

export interface HabitsHost {
  records: RecordStore;
  links?: LinkStore;
  account?: () => AccountRead;
  entity?: (events: EntityEvent[]) => Status;
  sync?: (operation: number) => SyncRead;
}
