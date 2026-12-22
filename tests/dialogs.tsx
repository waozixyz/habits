// Opens every Habits dialog in turn with long content. Each dialog prints
// "SHOT <name>" once it has settled, so tests/dialogs.py can take a picture
// at each window size and theme.
import { print } from "ziran";
import { appearance } from "../app-view";
import { state } from "../state";
import { model, readStatus, recordOwner } from "../data/client";
import { emptyRecords } from "../data/wire";
import { newHabit } from "../data/defaults";
import type { LinkDay, LinkDetails, LinkTarget, Question } from "../data/records";
import { links } from "../links/client";
import { findHabit } from "../habit/selectors";
import { editor } from "../editor/state";
import { openEntry } from "../day/entries";
import { EntryDialog } from "../day/entry-dialog";
import { CountDialog } from "../day/count-dialog";
import { HoldEditor } from "../statistics/hold-list";
import { holdDraft } from "../statistics/practice-state";
import { PracticePicker, AppPicker } from "../editor/linked-practices";
import { EditorConfirmation } from "../editor/confirmation";
import { RewardForm } from "../shop/form";
import { BorrowDialog, openBorrow } from "../shop/borrow";
import { BuyConfirmation } from "../shop/confirmation";
import { addReward } from "../shop/state";

const long =
  "Morning breathing, stretching and a short walk before work, even on rainy days";

function records() {
  const result = emptyRecords("");
  const habit = newHabit("fixture-entry", long, 0);
  habit.counter_enabled = true;
  habit.counter_target = 12;
  for (let i = 0; i < 9; i++) {
    habit.questions.push({
      id: i + 1,
      answer_type: 0,
      text: "Question " + (i + 1) + ": how did this part of the day go, and what would help next time?",
      goal: { kind: 0, low: 0, high: 0 }
    } as Question);
  }
  result.habits.push(habit);
  result.rewards.push({
    id: "fixture-reward",
    name: "An evening at the cinema with friends, popcorn and a drink included",
    price: 40,
    icon: 38,
    updated_at: 1,
    deleted_at: 0
  });
  return result;
}

model.value = records();
readStatus.value = "ok";
const targets: LinkTarget[] = [];
for (let i = 0; i < 16; i++) {
  targets.push({
    source: 1,
    id: "target-" + i,
    activity: i,
    mask: 0,
    name: "Practice " + (i + 1) + " with a long name that needs two lines",
    name_key: "",
    icon: 0
  });
}
links.value = { revision: "", targets, days: [] };
const session = {
  source: 1,
  id: "session",
  activity: 1,
  local_date: 0,
  started_at: 0,
  updated_at: 0,
  mood: 0,
  rounds: [95, 110, 120],
  details: {} as LinkDetails
} as LinkDay;

function hold(removing: boolean) {
  holdDraft.value = {
    point: {
      slot: 0,
      value: 110,
      good: 1,
      label: "Tuesday, 14 March · Breathing with retention, third session of the day",
      hold: { session, ago: 0, time: 0, round: 1, seconds: 110 }
    },
    owner: recordOwner.value,
    revision: "",
    text: "110",
    removing
  };
  state.dialog.value = "hold";
}

const steps: [string, () => void][] = [
  ["entry", () => {
    state.screen.value = "overview";
    state.openId.value = "fixture-entry";
    openEntry("");
  }],
  ["count", () => {
    state.openId.value = "fixture-entry";
    state.dialog.value = "count";
  }],
  ["hold-edit", () => hold(false)],
  ["hold-delete", () => hold(true)],
  ["practice-picker", () => {
    state.screen.value = "editor";
    editor.draft.value = newHabit("fixture-editor", long, 0);
    state.dialog.value = "practices";
  }],
  ["app-picker", () => {
    state.dialog.value = "apps";
  }],
  ["unsaved", () => {
    state.dialog.value = "unsaved";
  }],
  ["delete-habit", () => {
    state.dialog.value = "delete-habit";
  }],
  ["reward-editor", () => {
    state.screen.value = "shop";
    addReward();
  }],
  ["bank", () => {
    openBorrow();
  }],
  ["buy", () => {
    state.rewardId.value = "fixture-reward";
    state.dialog.value = "buy";
  }],
  // German has some of the longest button labels.
  ["de-unsaved", () => {
    state.locale.value = 1;
    state.screen.value = "editor";
    state.dialog.value = "unsaved";
  }],
  ["de-delete-habit", () => {
    state.dialog.value = "delete-habit";
  }],
  ["de-hold-edit", () => hold(false)],
  ["de-entry", () => {
    state.screen.value = "overview";
    state.openId.value = "fixture-entry";
    openEntry("");
  }],
  ["de-reward-editor", () => {
    state.screen.value = "shop";
    addReward();
  }],
  ["de-buy", () => {
    state.rewardId.value = "fixture-reward";
    state.dialog.value = "buy";
  }]
];

let step = -1,
  started = 0,
  shot = false;

function advance(time: number): boolean {
  if (step >= 0 && !shot && time - started > 1500) {
    shot = true;
    print("SHOT " + steps[step][0]);
  }
  if (step >= 0 && time - started < 2500) {
    return true;
  }
  state.dialog.value = "";
  holdDraft.value = undefined;
  step++;
  if (step === steps.length) {
    print("DONE");
    return false;
  }
  started = time;
  shot = false;
  steps[step][1]();
  return true;
}

export default (
  <window title="Habits dialogs" w={400} h={760}>
    <main
      className={appearance.className() + " habits"}
      style={appearance.style() + "padding:16px"}
      onFrame={(time) => appearance.frame(time) || advance(time)}
    >
      <p>{long}</p>
      {state.dialog.value === "entry" && findHabit(state.openId.value) ? (
        <EntryDialog />
      ) : undefined}
      {state.dialog.value === "count" && findHabit(state.openId.value) ? (
        <CountDialog />
      ) : undefined}
      {state.dialog.value === "hold" ? <HoldEditor /> : undefined}
      <section className="editor-screen">
        <PracticePicker />
        {state.dialog.value === "apps" ? <AppPicker /> : undefined}
        <EditorConfirmation />
      </section>
      <section className="shop-screen">
        <RewardForm />
        <BorrowDialog />
        {state.dialog.value === "buy" ? BuyConfirmation() : undefined}
      </section>
    </main>
  </window>
);
