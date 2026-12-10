export const collections = [
  "private.inbe.v1.habits",
  "private.inbe.v1.habit-days",
  "private.inbe.v1.habit-entries",
  "private.inbe.v1.habit-changes",
  "private.inbe.v1.habit-rewards",
  "private.inbe.v1.habit-coins",
  "private.inbe.v1.habit-settings"
];
export const groups = [
  "habits",
  "days",
  "entries",
  "changes",
  "rewards",
  "wallet",
  "settings"
];
export const schemas = [
  "habit",
  "day",
  "entry",
  "change",
  "reward",
  "wallet",
  "setting"
];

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
