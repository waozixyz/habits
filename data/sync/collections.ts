export const collections = [
  "private.inbe.v1.habits",
  "private.inbe.v1.habit-days",
  "private.inbe.v1.habit-entries",
  "private.inbe.v1.habit-changes",
  "private.inbe.v1.habit-rewards",
  "private.inbe.v1.habit-coins"
];
export const groups = ["habits", "days", "entries", "changes", "rewards", "wallet"];
export const schemas = ["habit", "day", "entry", "change", "reward", "wallet"];

export function collectionIndex(collection: string): number {
  for (let i = 0; i < collections.length; i++) {
    if (collections[i] === collection) {
      return i;
    }
  }
  return -1;
}

export function copyKey(collection: string, id: string): string {
  return "$" + JSON.stringify([collection, id]);
}

export function validId(id: string): boolean {
  if (!id.length || id.length > 160) {
    return false;
  }
  for (let i = 0; i < id.length; i++) {
    const c = id.charCodeAt(i);
    if (!(
      (c >= 48 && c <= 57) ||
      (c >= 65 && c <= 90) ||
      (c >= 97 && c <= 122) ||
      c === 46 ||
      c === 95 ||
      c === 58 ||
      c === 45
    )) {
      return false;
    }
  }
  return true;
}
