import type { BoundSession } from "../../../../modules/mesh/login";
import type { AccountScope } from "../../../../modules/storage/accounts";
import type { SyncSource } from "../data/sync/network";
import type { LinkProvider } from "./providers";

/** Context for a provider shipped as part of the same application bundle. */
export interface LinkContext {
  scope: AccountScope;
  current: () => boolean;
  refresh: () => void;
  request: () => void;
  session: () => BoundSession | undefined;
}

export interface LinkExtensionSession {
  provider: LinkProvider;
  sync?: SyncSource;
  close?: () => void;
}

export type LinkExtension = (context: LinkContext) => LinkExtensionSession | undefined;
