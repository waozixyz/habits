import { print } from "ziran";
import { documents, type DocumentStorage, type DocumentWrite } from "ziran/storage/documents";
import { commit, model, setRecordStore, settleWrites, writeStatus } from "../data/client";
import { documentName, load } from "../data/document";
import { emptyDay, newHabit } from "../data/defaults";
import { compactSnapshot } from "../data/compact";
import { createHabitMetrics } from "../habit/achievements";
import { emptyLinks } from "../links/sessions";
import { dayRuns } from "../data/day-runs";
import { indexedDay } from "../data/merge";
import { snapshotEncoder } from "../data/snapshot";
import { encodeHistory, historyLimit, historyPrefix } from "../data/history";
import { createStore } from "../data/store";
import { emptyRecords } from "../data/wire";
import { dateAgo } from "../habit/date";

const storage = documents("habits-split-test");
const seed = emptyRecords("initial");
seed.habits.push(newHabit("a", "Test", 0));
for (let i = 0; i < 3000; i++) seed.days.push(emptyDay("a", dateAgo(20261223, i)));
// Require identical wire bytes on repeated saves and after replacing a field.
const encode = snapshotEncoder();
const tea = [newHabit("a", 'Tea "杯"\n', 0)];
for (const habits of [tea, tea, [newHabit("a", "Other \\ name", 0)]]) {
  const records = { ...seed, habits };
  const history = { id: "a", digest: "b", count: 3000, positions: [{ at: 1, inserted: false }] };
  const document = { version: 1, receipts: {}, extra: "杯" };
  const expected = encodeHistory({ records, document: { ...document } }, history);
  if (encodeHistory({ records, document }, history, encode) !== expected) throw "Cached history differs";
}
const initial = JSON.stringify({ version: 1, receipts: {}, records: JSON.stringify(seed) });
const warm = snapshotEncoder();
const verified = compactSnapshot(initial, warm);
if (!verified || verified.records.days.length !== seed.days.length) throw "Compact shell rejected";
const meta = { id: "a", digest: "b", count: seed.days.length, positions: [{ at: 2, inserted: false }] };
if (encodeHistory(verified, meta, warm) !== encodeHistory(verified, meta)) throw "First delta differs";
if (compactSnapshot(" " + initial, warm)) throw "Noncanonical shell accepted";
function wait(write?: DocumentWrite) {
  const until = Date.now() + 10000;
  while (write && !write.done()) {
    if (write.failed()) throw "History write failed";
    if (write.conflict()) throw "Unexpected history write conflict";
    if (Date.now() > until) throw "History write still pending after 10 seconds";
  }
}
wait(storage.write(documentName, initial));
const store = createStore(storage);
let sequence = 0;
function tick(date: number, count: number) {
  const patch = emptyRecords("");
  patch.days.push({ ...emptyDay("a", date), count, completed: count > 0 });
  const receipt = store.commit({ id: String(++sequence), base: store.read().records.revision, records: patch });
  if (receipt.status !== "ok") throw "Commit rejected";
  wait(receipt.write);
  const expected = store.read().records;
  const file = storage.read(documentName).text;
  const fresh = load(documents("habits-split-test"));
  if (!fresh.history || file.length > 8000 || fresh.status !== "ok" ||
      JSON.stringify(fresh.records) !== JSON.stringify(expected)) throw "History differs after restart";
  if (indexedDay(fresh.records.days, "a", date)?.count !== count) throw "Restored date lookup";
  if (dayRuns(fresh.records.days)?.edits?.length !== fresh.history.positions.length ||
      JSON.stringify(createHabitMetrics()(fresh.records, emptyLinks())) !==
      JSON.stringify(createHabitMetrics()(expected, emptyLinks()))) throw "Restored award totals";
  return fresh.history;
}
const first = tick(20261224, 1);
const second = tick(20261224, 0);
const third = tick(20261221, 1);
if (first.id !== third.id || second.positions.length !== 1 || third.positions.length !== 2) throw "Excessive work";
const name = historyPrefix + third.id;
const original = storage.read(name).text;
wait(storage.write(name, original.slice(0, -1)));
if (load(documents("habits-split-test")).status !== "failed") throw "Corrupt history accepted";
wait(storage.write(name, original));
print("PASS durable day insert, edit, undo, restart and corruption detection");

// Kill before the main write is submitted. The only durable change so far
// must be an unreachable generation. A second writer still sees all old rows.
const race = documents("habits-checkpoint-race");
wait(race.write(documentName, initial));
// Exercise providers without native checkpoint support as well. Their
// two-step publish deliberately pauses until the first receipt is polled.
function portable(files: DocumentStorage): DocumentStorage {
  return { ...files, read: key => {
    const {ok, missing, text} = files.read(key);
    return {ok, missing, text};
  }};
}
const racing = createStore(portable(race));
const patch = emptyRecords("");
patch.days.push({ ...emptyDay("a", 20261224), count: 1, completed: true });
const losing = racing.commit({ base: racing.read().records.revision, id: "loser", records: patch });
if (!losing.write || race.read(documentName).text !== initial) throw "Published before checkpoint";
const winner = createStore(documents("habits-checkpoint-race"));
const winning = winner.commit({ base: winner.read().records.revision, id: "winner", records: patch });
wait(winning.write);
const stop = Date.now() + 5000;
while (!losing.write.conflict()) {
  if (losing.write.done() || losing.write.failed() || Date.now() > stop) throw "Expected conflict";
}
const won = load(documents("habits-checkpoint-race"));
if (won.records.revision !== winning.revision || won.document.receipts.loser ||
    won.document.receipts.winner !== winning.revision) throw "Competing writer lost";

const bulk = emptyRecords("");
bulk.days.push(emptyDay("a", 20261224), emptyDay("a", 20261222));
const rewrite = store.commit({ base: store.read().records.revision, id: "bulk", records: bulk });
wait(rewrite.write);
const rewritten = load(documents("habits-split-test"));
if (rewritten.status !== "ok" || rewritten.history || rewritten.records.days.length !== 3001 ||
    rewritten.records.revision !== rewrite.revision) throw "Full replacement lost history";
const removedBy = Date.now() + 5000;
while (!storage.read(name).missing) if (Date.now() > removedBy) throw "Obsolete history left behind";
print("PASS interruption, competing writers, receipt preservation and checkpoint retirement");

// Fill a generation without issuing hundreds of physical writes.
const generations = documents("habits-history-limit");
const head = JSON.parse(race.read(documentName).text);
const oldName = historyPrefix + head.history.id;
wait(generations.write(oldName, race.read(oldName).text));
const changed = seed.days.slice(0, historyLimit).map(row => ({ ...row, count: 3 }));
head.document.records = JSON.stringify({ ...seed, days: changed });
head.history.positions = changed.map((row, at) => ({ at, inserted: false }));
wait(generations.write(documentName, JSON.stringify(head)));
const full = createStore(generations);
const next = full.commit({ base: full.read().records.revision, id: "compact", records: patch });
if (next.status !== "ok") throw "Failed to rotate history";
wait(next.write);
const restored = load(documents("habits-history-limit"));
if (!restored.history || restored.history.id === head.history.id || restored.history.positions.length !== 1 ||
    restored.records.days.length !== 3001 || restored.records.days[historyLimit - 1].count !== 3 ||
    !restored.records.days[3000].completed) throw "Compaction lost changes";
const rotated = JSON.parse(generations.read(documentName).text);
rotated.history.positions[0].at = 3001;
wait(generations.write(documentName, JSON.stringify(rotated)));
if (load(documents("habits-history-limit")).status !== "failed") throw "Invalid edit position accepted";
print("PASS rotation after 512 changed days and malformed position rejection");

// Changing profiles stops polling. Hold the checkpoint receipt so the old
// profile must receive one complete document, even without a subsequent frame.
const old = documents("habits-history-handoff");
const other = documents("habits-history-new-owner");
wait(old.write(documentName, initial));
let staged = 0;
const delayed: DocumentStorage = {
  ...portable(old),
  writeIf: (key, text, expected) => {
    const write = old.writeIf(key, text, expected);
    if (key === documentName || !write) return write;
    staged++;
    return { ...write, done: () => false };
  }
};
setRecordStore(createStore(delayed));
commit(patch, undefined, undefined, true);
settleWrites(true);
if (writeStatus.value !== "pending" || staged !== 1) throw "Checkpoint was not pending";
setRecordStore(createStore(other));
if (model.value.days.length || !other.read(documentName).missing) throw "Tap went to the new owner";
const deadline = Date.now() + 5000;
while (old.read(documentName).text === initial) if (Date.now() > deadline) throw "Lost edit at handoff";
const previous = load(documents("habits-history-handoff"));
if (previous.history || previous.records.days.length !== 3001 || !previous.records.days[3000].completed)
  throw "Incomplete handoff";
print("PASS staged check-in stays with the previous owner on a profile change");

// Small writes should start immediately, even when the caller allows a preview.
const current = documents("habits-checkpoint-race");
let submissions = 0;
const counted: DocumentStorage = {
  ...current,
  writeIf: (key, text, expected) => {
    submissions++;
    return current.writeIf(key, text, expected);
  }
};
setRecordStore(createStore(counted));
const undo = emptyRecords("");
undo.days.push(emptyDay("a", 20261224));
commit(undo, undefined, undefined, true);
if (model.value.days[3000].completed || submissions !== 1) throw "Delayed repeat edit";
const expires = Date.now() + 5000;
while (writeStatus.value === "pending") {
  settleWrites();
  if (Date.now() > expires) throw "Timed out settling preview";
}
const durable = load(documents("habits-checkpoint-race"));
if (!durable.history || durable.history.id !== won.history?.id || durable.records.days[3000].completed)
  throw "Did not persist the preview against the original history";
print("PASS repeat tap submits only one small write during dispatch");

// A native first tap must finish without polling a receipt or another frame.
const background = documents("habits-native-handoff");
wait(background.write(documentName, initial));
if ("checkpoint" in background.read(documentName)) {
  if (load(background).checkpoint) throw "Read-only access prepared a generation";
  setRecordStore(createStore(background));
  commit(patch, undefined, undefined, true);
  setRecordStore(createStore(other));
  const timeout = Date.now() + 5000;
  const independent = documents("habits-native-handoff");
  while (independent.read(documentName).text === initial) {
    if (Date.now() > timeout) throw "First edit needed another frame";
  }
  const saved = load(independent);
  if (!saved.history || !saved.records.days[3000].completed || !other.read(documentName).missing)
    throw "Native edit crossed accounts";
  print("PASS native first save completes on the original account without polling");
}

// A day delta can still have a large header. Keep both checkpoint and
// subsequent encoding out of the tap, then flush the latter on handoff.
const wide = documents("habits-wide-header");
const many = { ...seed, habits: seed.habits.slice() };
for (let i = 1; i < 100; i++) many.habits.push(newHabit("h" + i, "Habit " + i, i));
const source = JSON.stringify({ version: 1, receipts: {}, records: JSON.stringify(many) });
wait(wide.write(documentName, source));
const wideStore = createStore(wide);
const base = wideStore.read().records.revision;
const delayedFirst = wideStore.commit({ base, id: "wide-first", records: patch }, true);
if (!delayedFirst.submit || !delayedFirst.preview?.days[3000].completed || delayedFirst.write)
  throw "Large first header was encoded during dispatch";
const submitted = delayedFirst.submit();
wait(submitted.write);
const afterFirst = wideStore.read().records;
if (!afterFirst.days[3000].completed || afterFirst.habits.length !== 100) throw "Missing first edit";
const receipt = wideStore.commit({ base: afterFirst.revision, id: "wide-repeat", records: undo }, true);
if (!receipt.submit || !receipt.preview || receipt.preview.days[3000].completed || receipt.write)
  throw "Large repeat header was encoded during dispatch";
wait(receipt.submit().write);
setRecordStore(createStore(wide));
commit(patch, undefined, undefined, true);
if (!model.value.days[3000].completed || settleWrites()) throw "Large header did not preserve preview";
setRecordStore(createStore(other));
const end = Date.now() + 5000;
const reloaded = documents("habits-wide-header");
while (!load(reloaded).records.days[3000]?.completed) {
  if (Date.now() > end) throw "Lost large header on account change";
}
if (!other.read(documentName).missing) throw "Large header crossed accounts";
print("PASS large first and repeat headers leave dispatch and flush on handoff");
