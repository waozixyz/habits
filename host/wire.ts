import { reply, revisionReply } from "../../../../modules/rpc/reply";
import { emptyRecords, validate, canonical } from "../data/wire";
import type { RecordRead, RecordReceipt } from "../data/contracts";
import type { Records, EntityEvent } from "../data/records";
import type { AccountRead, HostAccount, SyncRead, SyncState } from "./contracts";

export function decodeRecordsRead(text: string | undefined): RecordRead {
  const result = reply(text);
  if (result.status !== "ok") {
    return { status: result.status, records: emptyRecords("") };
  }
  return validate(result.data, "records")
    ? { status: "ok", records: result.data as Records }
    : { status: "failed", records: emptyRecords("") };
}

export function decodeReceipt(text: string | undefined): RecordReceipt {
  return revisionReply(text);
}

export function decodeAccount(text: string | undefined): AccountRead {
  const result = reply(text);
  if (result.status !== "ok") {
    return { status: result.status };
  }
  return validate(result.data, "account")
    ? { status: "ok", account: result.data as HostAccount }
    : { status: "failed" };
}

export function decodeSync(text: string | undefined): SyncRead {
  const result = reply(text);
  if (result.status !== "ok") {
    return { status: result.status };
  }
  return validate(result.data, "sync")
    ? { status: "ok", data: result.data as SyncState }
    : { status: "failed" };
}

export function encodeEvents(events: EntityEvent[]): string | undefined {
  const rows: Record<string, unknown>[] = [];
  for (let i = 0; i < events.length; i++) {
    if (!validate(events[i], "event")) {
      return undefined;
    }
    rows.push(canonical(events[i], "event"));
  }
  return JSON.stringify({ events: rows });
}
