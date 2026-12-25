import { print, type ClickEvent } from "ziran";
import { documents, type DocumentStorage, type DocumentWrite } from "ziran/storage/documents";
import { model, pendingDayPreview, setRecordStore, settleWrites, writeStatus } from "../data/client";
import { emptyDay, newHabit } from "../data/defaults";
import { documentName } from "../data/document";
import { prepareHistory } from "../data/snapshot";
import { createStore } from "../data/store";
import { emptyRecords } from "../data/wire";
import { dateAgo } from "../habit/date";
import { dayPress } from "../list/day-press";
import { state } from "../state";
import { notification, refreshNotifications } from "../notifications";

function check(ok: boolean, message: string) {
  if (!ok) throw message;
}
function write(handle: DocumentWrite | undefined) {
  if (!handle) throw "write rejected";
  const end = Date.now() + 5000;
  while (!handle.done()) {
    if (handle.failed() || handle.conflict() || Date.now() > end) throw "write failed";
  }
}
const storage = documents("habits-first-day");
const other = documents("habits-other-day");
let submissions = 0, reject = false, delivered = 0;
const observed: DocumentStorage = {
  ...storage,
  writeIf: (name, text, expected) => {
    submissions++;
    return reject ? undefined : storage.writeIf(name, text, expected);
  }
};
state.screen.value = "overview";
function select() {
  setRecordStore(createStore(observed), () => { delivered++; });
  prepareHistory([]);
}
function tap(index: number) {
  dayPress.click("a", dateAgo(20261224, index), { detail: 0 } as ClickEvent);
}
function saved() {
  const doc = JSON.parse(storage.read(documentName).text) as { records: string };
  return JSON.parse(doc.records) as typeof model.value;
}
function seed(text: string) {
  const records = emptyRecords("seed-" + text);
  records.initialized = true;
  records.habits.push(newHabit("a", "Fest 🪷", 0));
  for (let i = 0; i < 385; i++) records.days.push(emptyDay("a", dateAgo(20261224, i)));
  records.days[0].extra = text;
  const body = JSON.stringify(records);
  const value = text === "padded" ? body.split("},{").join("},\n{") : body;
  write(storage.write(documentName, JSON.stringify({version: 1, records: value, receipts: {}})));
  select();
}
for (const text of ["abc", "},{", "inner[]", "padded", "\\\"界🌎"]) {
  seed(text);
  for (const index of [128, 127, 384]) {
    const previous = submissions, notices = delivered;
    tap(index);
    check(model.value.days[index].completed && writeStatus.value === "pending", "missing preview");
    const preview = pendingDayPreview();
    check(preview === model.value, "day preview must be the visible model");
    check(!settleWrites() && submissions === previous && delivered === notices, "premature save");
    dayPress.background();
    check(pendingDayPreview() === undefined && preview === model.value, "unchanged receipt replaced preview");
    check(writeStatus.value === "ok" && submissions === previous + 1 && delivered === notices + 1,
          "expected one durable check-in");
    check(JSON.stringify(saved()) === JSON.stringify(model.value), "corrupt page or stale history");
  }
}
seed("switch");
tap(1);
setRecordStore(createStore(other));
check(!model.value.days.length && other.read(documentName).missing, "check-in crossed owners");
const until = Date.now() + 5000;
while (!saved().days[1].completed) if (Date.now() > until) throw "lost previous owner's tap";
seed("concurrent");
tap(2);
const newer = saved();
newer.revision = "external";
write(storage.write(documentName, JSON.stringify({ version: 1, records: JSON.stringify(newer), receipts: {} })));
dayPress.background();
check(writeStatus.value === "conflict" && model.value.revision === "external" &&
      !saved().days[2].completed, "concurrent edit overwritten");
seed("rollback");
refreshNotifications();
notification.value = "";
reject = true;
tap(3);
dayPress.background();
refreshNotifications();
check(pendingDayPreview() === undefined, "failed preview remained active");
check(!model.value.days[3].completed && writeStatus.value === "failed" &&
      (notification.value as string) === "results_write_failed", "failed submission did not roll back");
print("PASS first check-in, page boundaries, escaped data, account switch, conflict and rollback");
