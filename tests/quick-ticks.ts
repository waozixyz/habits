import { print } from "ziran";
import type { ClickEvent } from "ziran";
import type { DocumentWrite } from "ziran/storage/documents";
import { model, settleWrites, setRecordStore, writeStatus } from "../data/client";
import { newHabit } from "../data/defaults";
import { mergeRecords } from "../data/merge";
import type { Commit } from "../data/records";
import { emptyRecords } from "../data/wire";
import { dayPress } from "../list/day-press";
import { state } from "../state";

function check(ok: boolean, message: string) {
  if (!ok) throw message;
}

// A store whose writes stay pending until the test lets them finish.
let records = emptyRecords("start");
for (const id of ["a", "b", "c"]) {
  records.habits.push(newHabit(id, id, records.habits.length));
}
let finished = true;
let commits = 0;
const write = {
  done: () => finished,
  failed: () => false,
  conflict: () => false
} as DocumentWrite;
setRecordStore({
  read: () => ({ status: "ok", records }),
  commit: (change: Commit) => {
    commits++;
    finished = false;
    records = mergeRecords(records, change.records, change.id);
    return { status: "ok", revision: change.id, write };
  }
});

const date = 20261223;
const click = { detail: 0 } as ClickEvent;
function done(): string {
  return model.value.days
    .filter((row) => row.completed)
    .map((row) => row.habit_id)
    .sort()
    .join("");
}
function settle() {
  for (let i = 0; i < 10; i++) {
    finished = true;
    settleWrites();
    dayPress.flush();
  }
}

state.screen.value = "overview";
dayPress.click("a", date, click);
check(commits === 1 && writeStatus.value === "pending", "the first tap is being saved");
dayPress.click("b", date, click);
dayPress.click("c", date, click);
check(!dayPress.flush() && commits === 1, "later taps wait for it");
settle();
check(done() === "abc" && commits === 3, "all three are saved: " + done());

dayPress.click("a", date, click);
dayPress.click("b", date, click);
dayPress.click("b", date, click);
settle();
check(done() === "bc", "two taps on one day undo each other: " + done());

dayPress.click("b", date, click);
dayPress.click("c", date, click);
state.screen.value = "habit";
state.openId.value = "a";
settle();
check(done() === "c" && state.openId.value === "a", "an opened habit stays open");
state.screen.value = "overview";
settle();
check(done() === "", "the waiting tap is saved back in the list");

dayPress.click("a", date, click);
dayPress.click("b", date, click);
finished = true;
setRecordStore({
  read: () => ({ status: "ok", records: emptyRecords("other") }),
  commit: () => ({ status: "failed", revision: "" })
});
check(
  !dayPress.flush() && writeStatus.value === "ok",
  "never saved to another account"
);
print("PASS quick ticks are all saved");
