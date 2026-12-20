import { print } from "ziran";
import { documents } from "ziran/storage/documents";
import { createAccountStore } from "../data/account";
import { createStore } from "../data/store";
import { emptyRecords } from "../data/wire";
import { newHabit, emptyDay } from "../data/defaults";
import {
  commit,
  model,
  recordOwner,
  settleWrites,
  writeStatus
} from "../data/client";
import { setHost, refreshHost } from "../host/client";
import { editHabit, editor, hasUnsaved } from "../editor/state";

function check(ok: boolean, message: string) {
  if (!ok) throw message;
}
// Disposable local fixture only. No Entity service or network transport is created.
const storage = documents("habits-test-offline-account");
let scope = { owner: "fixture-owner", node: "https://fixture.invalid/one" };
let store = createAccountStore(storage, scope);
const seed = emptyRecords("");
seed.habits.push(newHabit("offline-habit", "Saved locally", 0));
const seeded = store.commit({
  base: store.read().records.revision,
  id: "seed",
  records: seed
});
check(seeded.status === "ok", "seed accepted locally");
if (seeded.write !== undefined) {
  for (let i = 0; i < 20000 && !seeded.write.done(); i++) {
    check(
      !seeded.write.failed() && !seeded.write.conflict(),
      "seed durable write"
    );
  }
  check(seeded.write.done(), "seed durability settled");
}
let syncFailed = false;
const host = {
  account: () => ({
    status: "ok" as const,
    account: { id: scope.owner, node: scope.node, name: "Fixture" }
  }),
  records: {
    read: () => store.read(),
    commit: (change: import("../data/records").Commit) => store.commit(change)
  },
  sync: () =>
    syncFailed
      ? { status: "failed" as const }
      : { status: "ok" as const, data: { pending: true, revision: "" } }
};
check(
  setHost(host) === "ok" && model.value.habits[0].name === "Saved locally",
  "selected-account records usable before first pull"
);
editHabit("offline-habit");
editor.draft.value = { ...editor.draft.value, name: "Unsaved draft" };
const owner = recordOwner.value;
check(hasUnsaved(), "draft exists");
check(
  refreshHost() === "ok" &&
    hasUnsaved() &&
    editor.draft.value.name === "Unsaved draft" &&
    recordOwner.value === owner,
  "pending pull preserves local draft and owner"
);
syncFailed = true;
check(
  refreshHost() === "ok" && hasUnsaved(),
  "failed pull keeps local editing usable"
);
const rows = emptyRecords("");
rows.days.push({ ...emptyDay("offline-habit", 20260101), completed: true });
commit(rows, owner);
for (let i = 0; i < 20000 && writeStatus.value === "pending"; i++)
  settleWrites();
check(writeStatus.value === "ok", "offline write becomes durable without pull");
const reopened = createAccountStore(storage, scope);
check(
  reopened.read().records.days[0].completed &&
    reopened.uploads(10).writes.length >= 2,
  "reopened selected account retains write and outbox"
);
check(
  createStore(storage).read().records.habits.length === 0,
  "guest untouched"
);
scope = { ...scope, node: "https://fixture.invalid/two" };
store = createAccountStore(storage, scope);
check(
  refreshHost() === "ok" && model.value.habits.length === 0 && !hasUnsaved(),
  "node switch isolates records and old draft ownership"
);
scope = { owner: "other-owner", node: "https://fixture.invalid/one" };
store = createAccountStore(storage, scope);
check(
  refreshHost() === "ok" && model.value.habits.length === 0,
  "owner switch isolates records"
);
print(
  "PASS offline account read/write, durable reopen, outbox, drafts and exact owner/node scope"
);
