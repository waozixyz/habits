import { parseJson } from "ziran";
import { isObject } from "ziran/json/json";
import type { Records, Commit } from "./records";
import { validLinkedApps, validTargetKeys } from "../links/targets";
import { rowFinder } from "./merge";

// Field order is the original v1 encoder order, used by commit receipts.
// s = string, b = boolean, i = int32, n = integer, m = optional local minute,
// l = optional linked target IDs, a = optional launcher package names.
const descriptors: Record<string, string> = {
  account: "id:s,name:s",
  event: "id:s,kind:i,habit_id:s,reward_id:s,halves:n,local_date:i,at:n",
  sync: "pending:b,revision:s",
  goal: "kind:i,low:i,high:i",
  schedule:
    "from:i,repeat:i,every:i,start:i,weekdays:i,month_days:i,last_day:i,week_of_month:i,formula:s",
  question: "id:n,answer_type:i,text:s,goal:goal",
  answer: "id:n,answer_type:i,question:s,value:s",
  habit:
    "schedules:[schedule,questions:[question,id:s,name:s,description:s,color_r:i,color_g:i,color_b:i,sort_order:i,sync_mode:i,sync_activity:i,counter_enabled:b,counter_target:i,weekdays:i,reminder_hour:i,deactivated:b,icon:i,difficulty:i,custom_coins:b,coin_halves:i,coins_from:i,span:b,span_goal:goal,updated_at:n,deleted_at:n,linked_targets:l,linked_apps:a",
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

interface Field {
  name: string;
  kind: string;
  shape?: Schema;
}

interface Schema {
  fields: Field[];
  id: boolean;
  habit: boolean;
  date: boolean;
  revision: boolean;
  key: boolean;
}

function named(names: string[], schema: string): boolean {
  for (let i = 0; i < names.length; i++) {
    if (names[i] === schema) {
      return true;
    }
  }
  return false;
}

function compile(): Record<string, Schema> {
  const result: Record<string, Schema> = {},
    links: Field[] = [],
    targets: string[] = [],
    names = Object.keys(descriptors);
  for (let i = 0; i < names.length; i++) {
    const schema = names[i],
      text = descriptors[schema],
      fields: Field[] = [];
    let start = 0;
    while (start < text.length) {
      let end = text.indexOf(",", start);
      if (end < 0) {
        end = text.length;
      }
      const separator = text.indexOf(":", start),
        kind = text.slice(separator + 1, end),
        field: Field = { name: text.slice(start, separator), kind };
      if (kind.charAt(0) === "[") {
        field.kind = "[";
        links.push(field);
        targets.push(kind.slice(1));
      } else if (kind.length > 1) {
        field.kind = "o";
        links.push(field);
        targets.push(kind);
      }
      fields.push(field);
      start = end + 1;
    }
    result[schema] = {
      fields,
      id: named(
        ["habit", "entry", "change", "reward", "wallet", "account", "event"],
        schema
      ),
      habit: named(["entry", "day", "change"], schema),
      date: named(["entry", "day"], schema),
      revision: named(["records", "sync"], schema),
      key: schema === "setting"
    };
  }
  for (let i = 0; i < links.length; i++) {
    links[i].shape = result[targets[i]];
  }
  return result;
}

const schemas = compile();

function integer(value: unknown): value is number {
  return (
    typeof value === "number" &&
    Math.floor(value) === value &&
    Math.abs(value) <= 9007199254740991
  );
}

function valueValid(value: Record<string, unknown>, field: Field): boolean {
  const item = value[field.name],
    kind = field.kind;
  if (kind === "s") {
    return typeof item === "string";
  }
  if (kind === "b") {
    return typeof item === "boolean";
  }
  if (kind === "a") {
    return item === undefined || validLinkedApps(item);
  }
  if (kind === "l") {
    return item === undefined || validTargetKeys(item);
  }
  if (kind === "n" || kind === "i" || kind === "m") {
    if (kind === "m" && item === undefined) {
      value[field.name] = 0;
      return true;
    }
    return (
      integer(item) &&
      (kind !== "i" || (item >= -2147483648 && item <= 2147483647)) &&
      (kind !== "m" || (item >= 0 && item <= 1440))
    );
  }
  if (kind === "[") {
    if (!Array.isArray(item)) {
      return false;
    }
    for (let i = 0; i < item.length; i++) {
      if (!shapeValid(item[i], field.shape as Schema)) {
        return false;
      }
    }
    return true;
  }
  return shapeValid(item, field.shape as Schema);
}

function rulesValid(value: Record<string, unknown>, shape: Schema): boolean {
  return (
    (!shape.id || value.id !== "") &&
    (!shape.habit || value.habit_id !== "") &&
    (!shape.date || (value.local_date as number) > 0) &&
    (!shape.revision || value.revision !== "") &&
    (!shape.key || value.key !== "")
  );
}

function shapeValid(value: unknown, shape: Schema): boolean {
  if (!isObject(value)) {
    return false;
  }
  const fields = shape.fields;
  for (let i = 0; i < fields.length; i++) {
    if (!valueValid(value, fields[i])) {
      return false;
    }
  }
  return rulesValid(value, shape);
}

export function validate(value: unknown, schema: string): boolean {
  const shape = schemas[schema];
  return shape !== undefined && shapeValid(value, shape);
}

export function validMerge(records: Records, changes: Records): boolean {
  const shape = schemas.records,
    fields = shape.fields;
  for (let i = 0; i < fields.length; i++) {
    const field = fields[i];
    if (field.kind !== "[") {
      if (!valueValid(records, field)) {
        return false;
      }
      continue;
    }
    const rows = records[field.name],
      changed = changes[field.name] as unknown[];
    if (!Array.isArray(rows)) {
      return false;
    }
    if (!changed.length) {
      continue;
    }
    const at = rowFinder(rows, field.name, changed.length);
    for (let j = 0; j < changed.length; j++) {
      const position = at(changed[j]);
      if (position < 0 || !shapeValid(rows[position], field.shape as Schema)) {
        return false;
      }
    }
  }
  return rulesValid(records, shape);
}

function canonicalShape(
  value: Record<string, unknown>,
  shape: Schema
): Record<string, unknown> {
  const result: Record<string, unknown> = {},
    fields = shape.fields;
  for (let i = 0; i < fields.length; i++) {
    const field = fields[i],
      name = field.name,
      kind = field.kind,
      item = value[name];
    if (kind === "[") {
      const source = item as Record<string, unknown>[],
        rows: Record<string, unknown>[] = [];
      for (let j = 0; j < source.length; j++) {
        rows.push(canonicalShape(source[j], field.shape as Schema));
      }
      result[name] = rows;
    } else if (kind === "o") {
      result[name] = canonicalShape(
        item as Record<string, unknown>,
        field.shape as Schema
      );
    } else if (
      (kind !== "m" || item !== 0) &&
      ((kind !== "l" && kind !== "a") || item !== undefined)
    ) {
      result[name] = item;
    }
  }
  return result;
}

export function canonical(
  value: Record<string, unknown>,
  schema: string
): Record<string, unknown> {
  return canonicalShape(value, schemas[schema]);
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
