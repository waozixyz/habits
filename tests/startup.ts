import { print } from "ziran";
import { documents } from "ziran/storage/documents";
import { now, today } from "ziran/time/time";
import { compactSnapshot } from "../data/compact";
import { dayRuns } from "../data/day-runs";
import { emptyDay, newHabit } from "../data/defaults";
import { encodeDocument, load } from "../data/document";
import { createStore } from "../data/store";
import { awardDays, indexedDay, mergeRecords } from "../data/merge";
import { snapshotEncoder } from "../data/snapshot";
import { validAccountDocument } from "../data/sync/state";
import { emptyRecords } from "../data/wire";
import { createHabitMetrics } from "../habit/achievements";
import { dateAgo } from "../habit/date";
import { scheduled } from "../habit/schedules";
import { emptyLinks } from "../links/sessions";
import { balanceOf, earned } from "../shop/wallet";

const rows = emptyRecords("before"), start = today(), stamp = now();
const habit = newHabit("test", "Mañana ☀ 🌅", 0);
rows.habits.push(habit);
let coins = 0;
for (let d = 0; d < 600; d++) {
  const row = emptyDay("test", dateAgo(start, d));
  row.completed = d % 4 === 0;
  row.count = d % 4 === 1 ? 1 : 0;
  row.session_count = d % 4 === 2 ? 1 : 0;
  row.completion_minute = d === 0 ? 1440 : 0;
  row.updated_at = stamp;
  rows.days.push(row);
  coins += earned(habit, row, []);
}
if (!coins || balanceOf(rows) !== coins) throw "Backdated coins changed";
const envelope = { version: 1, records: JSON.stringify(rows), receipts: { saved: "before" }, serverVersion: 3 };
const text = JSON.stringify(envelope);
const storage = documents("habits-startup-test");
function read(body: string) {
  return load({ ...storage, read: () => ({ ok: true, missing: false, text: body }) }, validAccountDocument);
}
const snapshot = read(text);
if (snapshot.status !== "ok" || snapshot.document.records !== undefined ||
    snapshot.expected?.text !== text || JSON.stringify(snapshot.records) !== envelope.records) throw "Compact read";
if (dayRuns(snapshot.records.days)?.weeks?.length !== 7) throw "Missing weekday summary";
for (const mask of [1, 2, 4, 8, 16, 32, 64, 128]) {
  const habits = [{ ...habit, weekdays: mask }];
  if (JSON.stringify(createHabitMetrics()({ ...snapshot.records, habits }, emptyLinks())) !==
      JSON.stringify(createHabitMetrics()({ ...rows, habits }, emptyLinks()))) throw "Weekday summary " + mask;
}
const metrics = createHabitMetrics();
if (JSON.stringify(metrics(snapshot.records, emptyLinks())) !==
    JSON.stringify(createHabitMetrics()(rows, emptyLinks()))) throw "Descending range awards";
const patch = emptyRecords("patch");
patch.days.push({ ...rows.days[0], completed: false });
const changed = mergeRecords(snapshot.records, patch, "after");
if (metrics(changed, emptyLinks())["habit.completed.count"] !== 449) throw "Edit after range awards";
const updated = snapshotEncoder()({ document: { ...snapshot.document }, records: changed }, snapshot);
if (updated !== JSON.stringify({ ...envelope, records: JSON.stringify(changed) })) throw "First paged edit";
if (encodeDocument(snapshot.document, snapshot.records) !== text) throw "Metadata lost";
if (read(JSON.stringify({ ...envelope, serverVersion: -1 })).status !== "failed") throw "Account metadata";
const nested = JSON.stringify({ version: 1, other: envelope.records, records: JSON.stringify(emptyRecords("empty")), receipts: {} });
if (compactSnapshot(nested) || read(nested).records.days.length) throw "Nested array substituted";
function replaceDay(first: string) {
  return JSON.stringify({ ...envelope, records: envelope.records.replace(JSON.stringify(rows.days[0]), first) });
}
for (const bad of ["\"local_date\":0", "\"completion_minute\":1441", "\"count\":2147483648",
  "\"session_count\":false", "\"updated_at\":9007199254740992", "\"completed\":1", "\"habit_id\":\"\""]) {
  const key = bad.split(":")[0];
  const day = JSON.stringify(rows.days[0]);
  const at = day.indexOf(key), comma = day.indexOf(",", at);
  const broken = replaceDay(day.slice(0, at) + bad + day.slice(comma < 0 ? day.length - 1 : comma));
  if (compactSnapshot(broken) || read(broken).status !== "failed") throw "Accepted " + bad;
}
const day = JSON.stringify(rows.days[0]);
for (const broken of [day.replace(":1440", ":01440"), day + ",", day.slice(0, -1)]) {
  if (compactSnapshot(replaceDay(broken))) throw "Invalid spelling";
}
for (const other of [{ ...rows.days[0], extra: "keep" }, { ...rows.days[0], habit_id: "日" }]) {
  const variant = replaceDay(JSON.stringify(other));
  const decoded = read(variant);
  // Valid extended rows take the general day decoder inside the compact envelope.
  const compact = compactSnapshot(variant);
  if (!compact || JSON.stringify(compact.records.days[0]) !== JSON.stringify(other) ||
      decoded.status !== "ok" || encodeDocument(decoded.document, decoded.records) !== variant ||
      JSON.stringify(decoded.records.days[0]) !== JSON.stringify(other)) throw "Extended or Unicode day";
}
for (const mask of [0, 5, 64, 128]) {
  const weekly = { ...habit, weekdays: mask };
  let hits = 0;
  for (const row of rows.days) {
    if ((row.completed || row.count || row.session_count) && scheduled(weekly, row.local_date)) hits++;
  }
  const result = createHabitMetrics()({ ...rows, habits: [weekly], days: [...rows.days, rows.days[0]] }, emptyLinks());
  if (result["habit.scheduled.max_days"] !== hits || result["habit.completed.days"] !== 450 ||
      result["habit.completed.count"] !== 450) throw "Weekly recount";
}
const duplicates = { ...rows, days: [rows.days[0], { ...rows.days[0], completed: false }] };
if (createHabitMetrics()(duplicates, emptyLinks())["habit.completed.count"] !== 0 ||
    !indexedDay(duplicates.days, "test", start)?.completed) throw "Duplicate day order changed";

let reads = 0, contents = text, version: string | undefined = "initial";
let racing = false;
const store = createStore({ ...storage, version: () => version,
  read: () => {
    reads++;
    if (racing) version = "during";
    return { ok: true, missing: false, text: contents };
  }
});
function expectRead(count: number, revision: string) {
  if (store.read().records.revision !== revision || reads !== count) throw "Unexpected read " + String(reads);
}
expectRead(1, "before");
expectRead(1, "before");
contents = updated;
version = "changed";
expectRead(2, "after");
version = "changing";
racing = true;
expectRead(3, "after");
racing = false;
contents = text;
expectRead(4, "before");
version = undefined;
expectRead(5, "before");
expectRead(6, "before");
print("PASS startup validation, first edit, account metadata, weekly recount and coins");

// One descending run, a reversal, another owner and a repeated date. Compare
// to the ordinary scan, including the six-day coin boundary and leap day.
const mixed = emptyRecords("mixed");
mixed.habits.push({ ...habit, coins_from: 20240306 }, { ...habit, id: "other", coins_from: 20240306 });
for (let i = 0; i < 600; i++) {
  const id = i >= 300 && i < 500 ? "other" : "test";
  const date = dateAgo(20240310, i < 300 ? i : i < 500 ? 500 - i : 900 - i);
  mixed.days.push({ ...emptyDay(id, date), completed: true, updated_at: 1709812800 });
}
mixed.days.push(emptyDay("test", 20240310));
function compactMixed() {
  return compactSnapshot(JSON.stringify({ ...envelope, records: JSON.stringify(mixed) }))!.records;
}
const packed = compactMixed();
if (!dayRuns(packed.days) || balanceOf(packed) !== balanceOf(mixed)) throw "Range balance";
for (let i = 0; i < 600; i++) {
  const row = packed.days[i];
  if (indexedDay(packed.days, row.habit_id, row.local_date) !== row) throw "Range position";
}
if (indexedDay(packed.days, "other", 20240311) || indexedDay(packed.days, "missing", start)) throw "Range miss";
for (const counter of [false, true]) {
  const habits = [mixed.habits[0], { ...mixed.habits[1], counter_enabled: counter, counter_target: 2 }];
  if (JSON.stringify(createHabitMetrics()({ ...packed, habits }, emptyLinks())) !==
      JSON.stringify(createHabitMetrics()({ ...mixed, habits }, emptyLinks()))) throw "Mixed range awards";
}
const update = emptyRecords("");
update.days.push({ ...packed.days[1], count: 23 });
const revised = mergeRecords(packed, update, "changed");
if (indexedDay(revised.days, "test", 20240309)?.count !== 23 ||
    indexedDay(revised.days, "test", 20240310) !== packed.days[0] ||
    awardDays(revised.days)["$test"]["20240310"].completed ||
    indexedDay(revised.days, "test", 20240310) !== packed.days[0]) throw "Range precedence";
mixed.days[0].local_date = 20230229;
if (dayRuns(compactMixed().days)) throw "Non-calendar range";
print("PASS compact date ranges, coin cutoff, duplicate precedence and sparse edits");

const shared = emptyRecords("shared");
for (const id of ["left", "right"]) {
  shared.habits.push({ ...habit, id, weekdays: id === "left" ? 5 : 64 });
  for (let i = 0; i < 400; i++) {
    shared.days.push({ ...emptyDay(id, dateAgo(20000301, i)), completed: i % 3 !== 1 });
  }
}
function summarySnapshot() {
  return compactSnapshot(JSON.stringify({ ...envelope, records: JSON.stringify(shared) }))!.records;
}
const both = summarySnapshot();
if (dayRuns(both.days)?.weeks?.length !== 14) throw "Missing second range";
for (const deleted_at of [0, 1]) {
  const habits = [shared.habits[0], { ...shared.habits[1], deleted_at }];
  if (JSON.stringify(createHabitMetrics()({ ...both, habits }, emptyLinks())) !==
      JSON.stringify(createHabitMetrics()({ ...shared, habits }, emptyLinks()))) throw "Shared date totals";
}
shared.days = [...shared.days, { ...emptyDay("right", 19920301), completed: true }];
const older = summarySnapshot();
if (dayRuns(older.days)?.weeks || JSON.stringify(createHabitMetrics()(older, emptyLinks())) !==
    JSON.stringify(createHabitMetrics()(shared, emptyLinks()))) throw "Eight-year date collision";
print("PASS weekly award summaries, overlapping dates, inactive owners and older histories");
