import { print, type ClickEvent } from "ziran";
import { documents } from "ziran/storage/documents";
import { monotonicMilliseconds } from "ziran/time/time";
import { createAccountStore } from "../data/account";
import { commit, model, patch, setRecordStore, writeStatus } from "../data/client";
import { newHabit } from "../data/defaults";
import { dayPress } from "../list/day-press";
import { state } from "../state";

// Run twice inside one private-app. The harness kills the writer at the marker.
const storage = documents("habits-background-test");
function select(owner: string) {
  const store = createAccountStore(storage, { owner, node: "https://fixture.invalid" });
  if (setRecordStore(store) !== "ok") throw "account read failed";
}
select("second");
if (model.value.days.length) throw "taps crossed accounts";
select("first");
if (model.value.habits.length === 0) {
  const seed = patch();
  seed.habits.push({
    ...newHabit("counter", "Count", 0),
    counter_enabled: true,
    counter_target: 10
  });
  commit(seed);
  dayPress.background();
  state.screen.value = "overview";
  for (let i = 0; i < 10; i++) {
    dayPress.click("counter", 20261223, { detail: 0 } as ClickEvent);
  }
  dayPress.background();
  print("BACKGROUND RETURNED");
  const stop = monotonicMilliseconds() + 5000;
  while (monotonicMilliseconds() < stop) {}
  throw "writer should have been killed";
}
const rows = model.value.days;
if (rows.length !== 1 || rows[0].count !== 10 || writeStatus.value !== "ok") {
  throw "wrong count after restart";
}
print("PASS ten background taps after SIGKILL");
