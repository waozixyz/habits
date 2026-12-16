import { installedLinks as sdkInstalledLinks } from "ziran/app/links";
import type { LinkRegistry, InstalledLinks } from "ziran/app/links";
import type { AccountScope } from "ziran/storage/accounts";

export type { InstalledLinks } from "ziran/app/links";

// Numeric sources identify historical persisted rows only. Every other
// installed provider uses source zero plus its own app identity.
function sourceForApp(id: string): number {
  return id === "practice" ? 1 : id === "diary" ? 2 : 0;
}

export function installedLinks(
  registry: LinkRegistry,
  scope: AccountScope
): InstalledLinks {
  return sdkInstalledLinks(registry, scope, sourceForApp);
}
