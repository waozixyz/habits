import { print } from "ziran";
import { model, readStatus, writeStatus, recordOwner } from "../data/client";
import { emptyRecords } from "../data/wire";
import { newHabit } from "../data/defaults";
import { createHabitPrinting } from "../printing";

function check(value: boolean, label: string) {
  if (!value) throw new Error("FAIL Habits printing: " + label);
  print("PASS Habits printing: " + label);
}
function verifyPrinting() {
  const records = emptyRecords("print-fixture");
  const future = newHabit("future", "Future habit", 2);
  future.weekdays = 128;
  const active = newHabit("active", "Current habit", 1);
  const archived = newHabit("archived", "Archived habit", 3);
  archived.deactivated = true;
  const deleted = newHabit("deleted", "Deleted habit", 4);
  deleted.deleted_at = 1;
  records.habits = [future, archived, active, deleted];
  model.value = records;
  readStatus.value = "ok";
  writeStatus.value = "ok";
  let readable = true;
  let identity = "fixture-account-a";
  const printing = createHabitPrinting(() => (readable ? identity : undefined));
  printing.open();
  const rows = printing.source()?.habits?.[0].items ?? [];
  check(
    rows.length === 2 &&
      rows[0].text === "Current habit" &&
      rows[1].text === "Future habit",
    "include all active habits in display order"
  );
  check(
    rows.every((item) => !item.checked),
    "future paper checkboxes start empty"
  );
  printing.configure({ taskText: "First account's manual task" });
  identity = "fixture-account-b";
  printing.frame();
  printing.open();
  check(
    printing.config.value?.taskText !== "First account's manual task",
    "manual tasks stay within their account settings"
  );
  recordOwner.value++;
  check(printing.frame() && !printing.opened.value, "scope change closes preview");
  readable = false;
  printing.open();
  check(!printing.opened.value, "unreadable account cannot open printing");
  readable = true;
  writeStatus.value = "pending";
  printing.open();
  check(!printing.opened.value, "pending edits cannot create a paper snapshot");
  print("PASS Habits printing lifecycle");
  print("HABITS_PRINTING_COMPLETE");
}
let complete = false;
function frame() {
  if (!complete) {
    complete = true;
    verifyPrinting();
  }
  return false;
}
export default (
  <window title="Habits printing regression" w={300} h={200}>
    <main onFrame={frame}>Habits printing regression</main>
  </window>
);
