import { print } from "ziran";
import { documents } from "ziran/storage/documents";
import { createAccountStore } from "../data/account";
import { createStore } from "../data/store";
import { emptyRecords } from "../data/wire";
import { newHabit } from "../data/defaults";
import { model, recordOwner, settleWrites, writeStatus } from "../data/client";
import { setHost, refreshHost } from "../host/client";
import { editHabit, editor, hasUnsaved, save } from "../editor/state";
import { dismissNotification, notification } from "../notifications";
import { state } from "../state";
import { stepCount } from "../habit/actions";
import { chronologicalCompletions } from "../history/chronology";

function check(ok: boolean, message: string) {
  if (!ok) throw message;
}
// Disposable local fixture only. No Entity service or network transport is created.
const storage = documents("habits-test-offline-account");
let scope = { owner: "fixture-owner", node: "https://fixture.invalid/one" };
let store = createAccountStore(storage, scope);
const seed = emptyRecords("");
seed.habits.push({
  ...newHabit("offline-habit", "Saved locally", 0),
  counter_enabled: true,
  counter_target: 0
});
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
// The real counter action records an intentional zero with completed=true.
stepCount("offline-habit", 20260101, 0);
for (let i = 0; i < 20000 && writeStatus.value === "pending"; i++)
  settleWrites();
check(writeStatus.value === "ok", "offline write becomes durable without pull");
const reopened = createAccountStore(storage, scope);
check(
  reopened.read().records.days[0].completed &&
    reopened.read().records.days[0].count === 0 &&
    reopened.uploads(10).writes.length >= 2,
  "reopened selected account retains write and outbox"
);
const saved = reopened.read().records;
const history = chronologicalCompletions(
  saved,
  { revision: "", targets: [], days: [] },
  saved.habits[0],
  20260320
);
check(
  history.done.length === 1 && history.done[0],
  "actual durable avoidance-zero action supplies single recorded history dot"
);
check(
  createStore(storage).read().records.habits.length === 0,
  "guest untouched"
);
// Archiving in the editor is confirmed once, after the write is durable.
function saveArchived(archived: boolean) {
  state.screen.value = "editor";
  editHabit("offline-habit");
  editor.draft.value.deactivated = archived;
  save();
  // A quick store has already written it when save() returns.
  check(
    notification.value === "" || writeStatus.value === "ok",
    `"${notification.value}" shows before the durable write`
  );
  for (let i = 0; i < 20000 && writeStatus.value === "pending"; i++)
    settleWrites();
  check(writeStatus.value === "ok", "editor save becomes durable");
  check(
    createAccountStore(storage, scope).read().records.habits[0].deactivated ===
      archived,
    "another store reads the saved habit"
  );
}
dismissNotification();
saveArchived(true);
check(
  model.value.habits[0].deactivated && notification.value === "habit_archived",
  "archiving in the editor is confirmed"
);
dismissNotification();
saveArchived(true);
check(notification.value === "", "an archived habit is not confirmed again");
saveArchived(false);
check(notification.value === "", "restoring a habit is not an archive");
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
