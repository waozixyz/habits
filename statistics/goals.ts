import type { Goal, ChangeRecord } from "../data/records";

export function parseGoal(text: string): Goal {
  const parts = [0, 0, 0];
  let part = 0,
    negative = false;
  for (let i = 0; i < text.length && part < 3; i++) {
    const code = text.charCodeAt(i);
    if (code === 58) {
      if (negative) {
        parts[part] = -parts[part];
      }
      part++;
      negative = false;
    } else if (code === 45) {
      negative = true;
    } else if (code >= 48 && code <= 57) {
      parts[part] = parts[part] * 10 + code - 48;
    }
  }
  if (part < 3 && negative) {
    parts[part] = -parts[part];
  }
  return { kind: parts[0], low: parts[1], high: parts[2] };
}

export function goalHistory(
  changes: ChangeRecord[],
  habit: string,
  question: number
): ChangeRecord[] {
  const rows: ChangeRecord[] = [];
  for (let i = 0; i < changes.length; i++) {
    const row = changes[i];
    if (
      row.habit_id !== habit ||
      row.deleted_at !== 0 ||
      (question === 0 ? row.kind !== 18 : row.kind !== 16 || row.question !== question)
    ) {
      continue;
    }
    if (rows.length >= 16) {
      for (let j = 1; j < rows.length; j++) {
        rows[j - 1] = rows[j];
      }
      rows[15] = row;
    } else {
      rows.push(row);
    }
  }
  return rows;
}

export function goalAt(current: Goal, versions: ChangeRecord[], at: number): Goal {
  if (!versions.length) {
    return current;
  }
  let goal = parseGoal(versions[0].old_value);
  for (let i = 0; i < versions.length; i++) {
    if (versions[i].changed_at <= at) {
      goal = parseGoal(versions[i].new_value);
    }
  }
  return goal;
}
