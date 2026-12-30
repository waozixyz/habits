import { print } from "ziran";
import { setRecordStore } from "../data/client";
import { newHabit } from "../data/defaults";
import { emptyRecords } from "../data/wire";
import { mergeRecords } from "../data/merge";
import { editHabit, editor, hasUnsaved, save, setHabitText } from "../editor/state";
import { back } from "../navigation/actions";
import { state } from "../state";

function check(ok: boolean, message: string) {
  if (!ok) throw message;
}

let records = emptyRecords("original");
records.habits.push(newHabit("water", "Water", 0));
setRecordStore({
  read: () => ({ status: "ok", records }),
  commit: (change) => {
    records = mergeRecords(records, change.records, change.id);
    return { status: "ok", revision: change.id };
  }
});
editHabit("water");
editor.section.value = "routine_title";
check(!hasUnsaved(), "opening a card does not change the habit");
editor.reminder.value = "9";
back();
check(
  !editor.section.value &&
    !editor.revealSection.value &&
    !state.dialog.value &&
    hasUnsaved(),
  "collapsing a panel keeps the draft"
);
back();
check(state.dialog.value === "unsaved", "leaving details protects changes");
back();
editor.section.value = "tracking_title";
setHabitText("name", "");
check(!save() && !editor.section.value, "invalid name returns to details");
setHabitText("name", "Drink water");
editor.draft.value.counter_enabled = true;
editor.section.value = "tracking_title";
editor.target.value = "10000";
check(!save() && !editor.section.value, "invalid target returns to details");
editor.target.value = "4";
editor.start.value = "2026-02-31";
check(
  !save() &&
    String(editor.section.value) === "routine_title" &&
    editor.revealSection.value,
  "invalid start opens schedule"
);
editor.start.value = "";
check(save(), "save from schedule");
editHabit("water");
check(
  !editor.section.value &&
    editor.reminder.value === "9" &&
    editor.draft.value.name === "Drink water",
  "saved fields reopen on details"
);
back();
check(
  state.screen.value !== "editor" && !state.dialog.value,
  "unchanged exit is quiet"
);
print("PASS Quick edit navigation, validation and saving");
