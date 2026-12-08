import { copyObject, mergeObject } from "../../../../modules/json/json";
import type { Records } from "./records";

export const recordGroups = [
  "habits",
  "days",
  "entries",
  "changes",
  "rewards",
  "wallet",
  "settings"
];

export function rowId(row: Record<string, unknown>, group: string): string {
  return group === "days"
    ? String(row.habit_id) + ":" + String(row.local_date)
    : String(group === "settings" ? row.key : row.id);
}

export function indexRows(rows: unknown[], group: string): Record<string, number> {
  const positions: Record<string, number> = {};
  for (let i = 0; i < rows.length; i++) {
    const key = "$" + rowId(rows[i] as Record<string, unknown>, group);
    if (positions[key] === undefined) {
      positions[key] = i;
    }
  }
  return positions;
}

function mergeRows(
  before: unknown[],
  changes: unknown[],
  group: string,
  timestamp: number
): unknown[] {
  const rows: Record<string, unknown>[] = [],
    positions = indexRows(before, group);
  for (let i = 0; i < before.length; i++) {
    rows.push(before[i] as Record<string, unknown>);
  }
  for (let i = 0; i < changes.length; i++) {
    const change = changes[i] as Record<string, unknown>,
      key = "$" + rowId(change, group),
      at = positions[key];
    const previous = at !== undefined ? rows[at] : {};
    const next = mergeObject(previous, change);
    if (timestamp > 0) {
      next.updated_at = Math.max(
        timestamp,
        change.updated_at as number,
        at !== undefined ? (previous.updated_at as number) + 1 : 0
      );
    }
    if (at !== undefined) {
      rows[at] = next;
    } else {
      positions[key] = rows.length;
      rows.push(next);
    }
  }
  return rows;
}

export function mergeRecords(
  before: Records,
  changes: Records,
  revision: string,
  timestamp = 0
): Records {
  const result = copyObject(before) as Records;
  result.revision = revision;
  result.initialized = before.initialized || changes.initialized;
  for (let i = 0; i < recordGroups.length; i++) {
    const group = recordGroups[i];
    result[group] = mergeRows(
      before[group] as unknown[],
      changes[group] as unknown[],
      group,
      timestamp
    );
  }
  return result;
}
