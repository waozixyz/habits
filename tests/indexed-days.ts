import { documents } from "ziran/storage/documents";
import { sha256 } from "ziran/crypto/sha256";
import { restoreHistory } from "../data/history";
import { print } from "ziran";
import { compactSnapshot } from "../data/compact";
import { dayRuns, habitDays } from "../data/day-runs";
import { emptyDay } from "../data/defaults";
import { emptyRecords } from "../data/wire";
import { mergeRecords } from "../data/merge";
import { mergeAccountRecords } from "../data/order";
import { dateAgo } from "../habit/date";

// Construct the Moto row count without keeping a second full record array.
const block = emptyRecords("start");
for (let i = 0; i < 2048; i++) {
  block.days.push({ ...emptyDay("a", dateAgo(20261231, 2047 - i)),
    completed: i % 2 === 0, count: 2147483647 - i, session_count: i,
    updated_at: 999999999999999 - i, completion_minute: i % 1441 });
}
function body(n: number) {
  return JSON.stringify(JSON.stringify(block.days.slice(0, n))).slice(2, -2);
}
const shell = JSON.stringify({ version: 1, receipts: { name: "🌅" }, records: JSON.stringify(emptyRecords("start")) });
const marker = '\\"days\\":[';
const split = shell.indexOf(marker) + marker.length;
function read(rows: string) {
  const snapshot = compactSnapshot(shell.slice(0, split) + rows + shell.slice(split));
  if (!snapshot) throw "Rejected history";
  return snapshot.records;
}
const chunk = body(2048);
const records = read((chunk + ",").repeat(42) + body(1817));
const days = records.days, index = dayRuns(days);
if (!index || index.ordered.length !== 43 || days.length !== 87833 || index.weeks?.length !== 301) throw "Run boundaries";
for (const i of [0, 1440, 2047, 2048, 4097, 87832]) {
  if (JSON.stringify(days[i]) !== JSON.stringify(block.days[i % 2048]) || days[i] !== days[i]) throw "Wrong row " + i;
}
const date = block.days[1700].local_date;
if (habitDays(index, "a", date, date).length !== 43) throw "Duplicates lost";
const patch = emptyRecords("");
patch.days.push(emptyDay("a", date));
const next = mergeRecords(records, patch, "next");
if (next.days[1700].count || !days[1700].count || !next.days[3748].count) throw "First duplicate edit";
function untouched(rows: typeof days) {
  const slot = Object.getOwnPropertyDescriptor(Object.getPrototypeOf(rows), "301");
  if (slot?.value !== 301) throw "Decoded unrelated row";
}
untouched(days);
untouched(next.days);
const sorted = read(chunk);
patch.days = [emptyDay("0", date)];
const inserted = mergeAccountRecords(sorted, patch, "insert", 1);
untouched(sorted.days);
if (inserted.days.length !== 2049 || inserted.days[0].habit_id !== "0" ||
    JSON.stringify(inserted.days.slice(1)) !== JSON.stringify(block.days)) throw "Sorted insert";
// Replay changes at final positions, including a replacement between inserts.
const base = '"[' + chunk + ']"';
const storage = { ...documents("habits-index-test"), read: () => ({ ok: true, missing: false, text: base }) };
const changes = emptyRecords("restored");
changes.days = [emptyDay("0", date), emptyDay("a", date), emptyDay("b", date)];
const history = { id: "a".repeat(64), digest: sha256(base), count: 2048,
  positions: [{ at: 0, inserted: true }, { at: 1701, inserted: false }, { at: 2049, inserted: true }] };
function restore() {
  return restoreHistory(storage, { history, document: { version: 1, receipts: {}, records: JSON.stringify(changes) } });
}
const restored = restore();
if (!restored || dayRuns(restored.records.days)?.edits?.length !== 3) throw "Checkpoint summary";
const expected = block.days.slice();
expected[1700] = changes.days[1];
expected.unshift(changes.days[0]);
expected.push(changes.days[2]);

if (JSON.stringify(restored.records.days) !== JSON.stringify(expected)) throw "Checkpoint order";
history.positions[1].at++;
if (restore()) throw "Mismatched replacement accepted";
print("PASS indexed 87,833 days, page boundaries, exact integers, duplicate dates and ordered edits");
