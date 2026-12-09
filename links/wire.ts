import {
  reply,
  replyStatus as statusOf,
  revisionReply
} from "../../../../modules/rpc/reply";
import { isObject } from "../../../../modules/json/json";
import type { Links, LinkEdit, LinkOpen } from "../data/records";
import type { Status } from "../data/endpoints";
import type { LinkRead, LinkReceipt } from "./contracts";
import { validLinkName } from "./contracts";

function integer(value: unknown, small: boolean): boolean {
  return (
    typeof value === "number" &&
    Math.floor(value) === value &&
    Math.abs(value) <= 9007199254740991 &&
    (!small || (value >= -2147483648 && value <= 2147483647))
  );
}

function fields(
  value: unknown,
  numbers: string[],
  strings: string[],
  small: boolean
): boolean {
  if (!isObject(value)) {
    return false;
  }
  for (let i = 0; i < numbers.length; i++) {
    if (!integer(value[numbers[i]], small)) {
      return false;
    }
  }
  for (let i = 0; i < strings.length; i++) {
    if (typeof value[strings[i]] !== "string") {
      return false;
    }
  }
  return true;
}

export function validLinks(value: unknown): value is Links {
  if (
    !isObject(value) ||
    typeof value.revision !== "string" ||
    !value.revision ||
    !Array.isArray(value.targets) ||
    !Array.isArray(value.days)
  ) {
    return false;
  }
  for (let i = 0; i < value.targets.length; i++) {
    const row = value.targets[i];
    if (
      !fields(
        row,
        ["source", "activity", "mask", "icon"],
        ["id", "name", "name_key"],
        true
      ) ||
      row.id === "" ||
      (row.app !== undefined &&
        (typeof row.app !== "string" ||
          !validLinkName(row.app) ||
          !validLinkName(row.id))) ||
      (row.view !== undefined &&
        row.view !== "open" &&
        row.view !== "rounds" &&
        row.view !== "duration" &&
        row.view !== "repetitions") ||
      (row.exclusive !== undefined && typeof row.exclusive !== "boolean") ||
      (row.editable !== undefined && typeof row.editable !== "boolean")
    ) {
      return false;
    }
  }
  for (let i = 0; i < value.days.length; i++) {
    const row = value.days[i];
    if (
      !fields(row, ["source", "activity", "local_date"], ["id"], true) ||
      row.id === "" ||
      (row.app !== undefined &&
        (typeof row.app !== "string" || !validLinkName(row.app))) ||
      row.local_date <= 0 ||
      !integer(row.started_at, false) ||
      !integer(row.updated_at, false) ||
      !Array.isArray(row.rounds) ||
      !fields(
        row.details,
        [
          "version",
          "duration_seconds",
          "repetitions",
          "start_seconds",
          "end_seconds",
          "cycles"
        ],
        ["item", "title"],
        true
      )
    ) {
      return false;
    }
    if (row.mood === undefined) {
      row.mood = 0;
    }
    if (!integer(row.mood, true) || row.mood < 0 || row.mood > 5) {
      return false;
    }
    for (let j = 0; j < row.rounds.length; j++) {
      if (!integer(row.rounds[j], true)) {
        return false;
      }
    }
  }
  return true;
}

export function replyStatus(value: unknown): Status {
  return statusOf(value);
}

export function decodeLinkRead(text: string | undefined): LinkRead {
  const result = reply(text);
  if (result.status !== "ok") {
    return { status: result.status };
  }
  return validLinks(result.data)
    ? { status: "ok", data: result.data }
    : { status: "failed" };
}

export function decodeLinkReceipt(text: string | undefined): LinkReceipt {
  return revisionReply(text);
}

export function encodeLinkEdit(value: LinkEdit): string {
  return JSON.stringify({
    base: value.base,
    id: value.id,
    session_id: value.session_id,
    deleted: value.deleted,
    rounds: value.rounds,
    app: value.app,
    source: value.app === undefined ? undefined : value.source
  });
}

export function encodeLinkOpen(value: LinkOpen): string {
  return JSON.stringify({
    source: value.source,
    id: value.id,
    local_date: value.local_date,
    app: value.app
  });
}
