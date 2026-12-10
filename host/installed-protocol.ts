import type { AccountScope } from "ziran/storage/accounts";

export const habitsRecordsCapability = "xyz.waozi.habits.records";
export const habitsRecordsVersion = 1;
export const recordCommitResult = "habits.v1.records.commit-result";
export const requestLifetime = 30;

export function recordsRequestProof(
  scope: AccountScope,
  endpoint: string,
  request: string,
  issued: number
): string {
  return JSON.stringify([
    habitsRecordsCapability,
    habitsRecordsVersion,
    scope.owner,
    scope.node,
    endpoint,
    issued,
    request
  ]);
}
