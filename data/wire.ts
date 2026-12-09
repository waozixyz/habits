import { parseJson } from "ziran";
import { isObject } from "../../../../modules/json/json";
import type { Records, Commit } from "./records";
import { validTargetKeys } from "../links/targets";

// Field order is the original v1 encoder order, used by commit receipts.
// s = string, b = boolean, i = int32, n = integer, m = optional local minute,
// l = optional list of qualified linked target IDs.
const schemas: Record<string, string> = {
  account: "id:s,name:s",
  event: "id:s,kind:i,habit_id:s,reward_id:s,halves:n,local_date:i,at:n",
  sync: "pending:b,revision:s",
  goal: "kind:i,low:i,high:i",
  schedule:
    "from:i,repeat:i,every:i,start:i,weekdays:i,month_days:i,last_day:i,week_of_month:i,formula:s",
  question: "id:n,answer_type:i,text:s,goal:goal",
  answer: "id:n,answer_type:i,question:s,value:s",
  habit:
    "schedules:[schedule,questions:[question,id:s,name:s,description:s,color_r:i,color_g:i,color_b:i,sort_order:i,sync_mode:i,sync_activity:i,counter_enabled:b,counter_target:i,weekdays:i,reminder_hour:i,deactivated:b,icon:i,difficulty:i,custom_coins:b,coin_halves:i,coins_from:i,span:b,span_goal:goal,updated_at:n,deleted_at:n,linked_targets:l",
  day: "habit_id:s,local_date:i,completed:b,count:i,session_count:i,updated_at:n,completion_minute:m",
  entry:
    "answers:[answer,id:s,habit_id:s,local_date:i,started_at:n,ended_at:n,start_minute:m,updated_at:n,deleted_at:n",
  change:
    "id:s,habit_id:s,changed_at:n,kind:i,question:n,question_text:s,old_value:s,new_value:s,updated_at:n,deleted_at:n",
  reward: "id:s,name:s,price:i,icon:i,updated_at:n,deleted_at:n",
  wallet:
    "id:s,kind:i,reward_id:s,name:s,coins:n,at:n,local_date:i,updated_at:n,deleted_at:n",
  setting: "key:s,value:s,updated_at:n",
  rows: "initialized:b,habits:[habit,days:[day,entries:[entry,changes:[change,rewards:[reward,wallet:[wallet,settings:[setting",
  records:
    "initialized:b,habits:[habit,days:[day,entries:[entry,changes:[change,rewards:[reward,wallet:[wallet,settings:[setting,revision:s"
};

export function emptyRecords(revision: string): Records {
  return {
    revision,
    initialized: false,
    habits: [],
    days: [],
    entries: [],
    changes: [],
    rewards: [],
    wallet: [],
    settings: []
  };
}

function integer(value: unknown): value is number {
  return (
    typeof value === "number" &&
    Math.floor(value) === value &&
    Math.abs(value) <= 9007199254740991
  );
}

export function validate(value: unknown, schema: string): boolean {
  if (!isObject(value)) {
    return false;
  }
  const fields = schemas[schema];
  if (typeof fields !== "string") {
    return false;
  }
  let start = 0;
  while (start < fields.length) {
    let end = fields.indexOf(",", start);
    if (end < 0) {
      end = fields.length;
    }
    const separator = fields.indexOf(":", start),
      name = fields.slice(start, separator),
      kind = fields.slice(separator + 1, end);
    const field = value[name];
    if (kind === "s") {
      if (typeof field !== "string") {
        return false;
      }
    } else if (kind === "b") {
      if (typeof field !== "boolean") {
        return false;
      }
    } else if (kind === "l") {
      if (field !== undefined && !validTargetKeys(field)) {
        return false;
      }
    } else if (kind === "n" || kind === "i" || kind === "m") {
      if (kind === "m" && field === undefined) {
        value[name] = 0;
      } else if (
        !integer(field) ||
        (kind === "i" && (field < -2147483648 || field > 2147483647)) ||
        (kind === "m" && (field < 0 || field > 1440))
      ) {
        return false;
      }
    } else if (kind.charAt(0) === "[") {
      if (!Array.isArray(field)) {
        return false;
      }
      for (let i = 0; i < field.length; i++) {
        if (!validate(field[i], kind.slice(1))) {
          return false;
        }
      }
    } else if (!validate(field, kind)) {
      return false;
    }
    start = end + 1;
  }
  if (
    (schema === "habit" ||
      schema === "entry" ||
      schema === "change" ||
      schema === "reward" ||
      schema === "wallet") &&
    value.id === ""
  ) {
    return false;
  }
  if (
    (schema === "entry" || schema === "day" || schema === "change") &&
    value.habit_id === ""
  ) {
    return false;
  }
  if ((schema === "entry" || schema === "day") && (value.local_date as number) <= 0) {
    return false;
  }
  if ((schema === "account" || schema === "event") && value.id === "") {
    return false;
  }
  if ((schema === "records" || schema === "sync") && value.revision === "") {
    return false;
  }
  if (schema === "setting" && value.key === "") {
    return false;
  }
  return true;
}

export function canonical(
  value: Record<string, unknown>,
  schema: string
): Record<string, unknown> {
  const result: Record<string, unknown> = {},
    fields = schemas[schema];
  let start = 0;
  while (start < fields.length) {
    let end = fields.indexOf(",", start);
    if (end < 0) {
      end = fields.length;
    }
    const separator = fields.indexOf(":", start),
      name = fields.slice(start, separator),
      kind = fields.slice(separator + 1, end);
    const field = value[name];
    if (kind.charAt(0) === "[") {
      const source = field as Record<string, unknown>[],
        rows: Record<string, unknown>[] = [];
      for (let i = 0; i < source.length; i++) {
        rows.push(canonical(source[i], kind.slice(1)));
      }
      result[name] = rows;
    } else if (kind.length > 1) {
      result[name] = canonical(field as Record<string, unknown>, kind);
    } else if ((kind !== "m" || field !== 0) && (kind !== "l" || field !== undefined)) {
      result[name] = field;
    }
    start = end + 1;
  }
  return result;
}

export function decodeRecords(text: string): { ok: boolean; records: Records } {
  const result = parseJson(text);
  return result.ok && validate(result.value, "records")
    ? { ok: true, records: result.value as Records }
    : { ok: false, records: emptyRecords("") };
}

export function encodeCommit(change: Commit): string {
  return JSON.stringify({
    records: canonical(change.records, "rows"),
    base: change.base,
    id: change.id
  });
}
