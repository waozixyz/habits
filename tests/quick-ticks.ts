import { print } from "ziran";
import type { ClickEvent } from "ziran";
import type { DocumentWrite } from "ziran/storage/documents";
import { model, settleWrites, setRecordStore, writeStatus } from "../data/client";
import { newHabit } from "../data/defaults";
import { mergeRecords } from "../data/merge";
import type { Commit } from "../data/records";
import { emptyRecords } from "../data/wire";
import { dayPress } from "../list/day-press";
import { notification, refreshNotifications } from "../notifications";
import { state } from "../state";

function check(ok: boolean, message: string) {
  if (!ok) throw message;
}

// A store whose writes stay pending until the test lets them finish.
let records = emptyRecords("start");
for (const id of ["a", "b", "c"]) {
  records.habits.push(newHabit(id, id, records.habits.length));
}
records.habits.push({
  ...newHabit("counter", "Count", 3),
  counter_enabled: true,
  counter_target: 10
});
function switchAccount() {
  setRecordStore({
    read: () => ({ status: "ok", records: { ...records, revision: "other" } }),
    commit: () => ({ status: "failed", revision: "" })
  });
}
let switchOnPoll = false;
let staged = records;
let polls = 0;
let finished = true;
let commits = 0;
const write = {
  done: () => {
    if (switchOnPoll) {
      switchAccount();
      return true;
    }
    if (!finished && --polls > 0) return false;
    records = staged;
    finished = true;
    return true;
  },
  failed: () => false,
  conflict: () => false
} as DocumentWrite;
setRecordStore({
  read: () => ({ status: "ok", records }),
  commit: (change: Commit) => {
    commits++;
    finished = false;
    polls = 12;
    staged = mergeRecords(records, change.records, change.id);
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
check(done() === "abc" && commits === 3, "separate days saved individually: " + done());

dayPress.click("a", date, click);
dayPress.click("b", date, click);
dayPress.click("b", date, click);
settle();
check(done() === "bc" && commits === 5, "two taps on one day undo each other: " + done());

dayPress.click("b", date, click);
dayPress.click("c", date, click);
state.screen.value = "habit";
state.openId.value = "a";
settle();
check(done() === "c" && state.openId.value === "a", "an opened habit stays open");
state.screen.value = "overview";
settle();
check(done() === "", "the waiting tap is saved back in the list");

state.screen.value = "day";
state.openId.value = "counter";
state.activeDate.value = date;
const first = commits;
for (let i = 0; i < 10; i++) dayPress.click("counter", date, click);
dayPress.decrement();
check(commits === first + 1, "one day write in flight");
settle();
check(records.days.find((row) => row.habit_id === "counter")?.count === 9,
  "day increments and decrement survive a delayed save");
check(commits === first + 2, "one ordered batch for waiting day presses");
for (let i = 0; i < 10; i++) dayPress.decrement();
dayPress.click("counter", date, click);
state.screen.value = "habit";
state.openId.value = "b";
settle();
check(records.days.find((row) => row.habit_id === "counter")?.count === 1,
  "apply the floor before the final increment");
check(state.openId.value === "b", "settling day edits must not change selection");
state.screen.value = "day";
state.openId.value = "counter";
dayPress.decrement();
settle();
state.screen.value = "overview";
const start = commits;
for (let i = 0; i < 10; i++) dayPress.click("counter", date, click);
check(commits === start + 1, "nine taps queued");
state.screen.value = "habit";
state.openId.value = "a";
dayPress.background();
dayPress.background();
check(commits === start + 2 && writeStatus.value === "ok", "one durable background batch");
check(records.days.find((row) => row.habit_id === "counter")?.count === 10, "ten saved");
check(state.openId.value === "a", "background preserves selection");
state.screen.value = "overview";
dayPress.click("a", date, click);
dayPress.click("b", date, click);
dayPress.click("b", date, click);
dayPress.click("c", date, click);
dayPress.background();
check(done() === "accounter", "queued checkboxes preserve order and parity");
dayPress.click("a", date, click);
dayPress.click("b", date, click);
switchOnPoll = true;
dayPress.background();
check(
  !dayPress.flush() && writeStatus.value === "ok",
  "never saved to another account"
);

// A failed save shows its tick, then takes it back and reports a toast.
records = emptyRecords("rollback");
for (const id of ["a", "b"]) {
  records.habits.push(newHabit(id, id, records.habits.length));
}
const rejected: DocumentWrite = {
  done: () => false,
  failed: () => true,
  conflict: () => false
};
setRecordStore({
  read: () => ({ status: "ok", records }),
  commit: (change: Commit) => ({
    status: "ok",
    revision: change.id,
    preview: mergeRecords(records, change.records, change.id),
    write: rejected
  })
});
refreshNotifications();
notification.value = "";
dayPress.click("a", date, click);
check(done() === "a", "the accepted tick shows before the failure");
settleWrites();
check(writeStatus.value === "failed", "the failed receipt is reported");
check(done() === "", "the failed tick is taken back");
refreshNotifications();
check(
  (notification.value as string) === "results_write_failed",
  "the failure is a toast: " + notification.value
);
print("PASS quick ticks are saved, failures roll back with a toast");
