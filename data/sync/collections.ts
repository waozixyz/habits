import { defineCollections } from "waozi/entity/collections";

export const registry = defineCollections({
  app: "inbe",
  version: 1,
  kinds: [
    { name: "habits", schema: "habit", keyId: "breathing-main-1", doc: "Habits habits records." },
    { name: "habit-days", schema: "day", keyId: "breathing-main-1", doc: "Habits days records." },
    { name: "habit-entries", schema: "entry", keyId: "breathing-main-1", doc: "Habits entries records." },
    { name: "habit-changes", schema: "change", keyId: "breathing-main-1", doc: "Habits changes records." },
    { name: "habit-rewards", schema: "reward", keyId: "breathing-main-1", doc: "Habits rewards records." },
    { name: "habit-coins", schema: "wallet", keyId: "breathing-main-1", doc: "Habits wallet records." },
    { name: "habit-settings", schema: "setting", keyId: "breathing-main-1", doc: "Habits settings records." },
  ]
});
export const collections = registry.map((kind) => kind.collection);
export const schemas = registry.map((kind) => kind.schema);
export const groups = [
  "habits",
  "days",
  "entries",
  "changes",
  "rewards",
  "wallet",
  "settings"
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
