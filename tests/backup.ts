// Exports made-up habits into a ZIP and imports them, whole, twice, joined, damaged and
// interrupted: ziran run tests/backup.ts
import { parseJson, print } from "ziran";
import { copyObject } from "ziran/json/json";
import { workspace } from "ziran/files/workspace";
import { accountDocuments } from "ziran/storage/accounts";
import { documents } from "ziran/storage/documents";
import type { DocumentStorage } from "ziran/storage/documents";
import type { RemoteWrite } from "ziran/sync/inbox";
import { create, open } from "ziran/zip/zip";
import { createAccountStore } from "../data/account";
import { createHabitsBackup } from "../data/backup-jobs";
import type {
  BackupJob,
  HabitsBackup,
  HabitsBackupAccess,
  HabitsImport
} from "../data/backup-jobs";
import { backupEncoder } from "../data/backup-encode";
import { startBackupRead, startBackupMerge, writeHabitsBackup } from "../data/backup";
import { createBackupStore } from "../data/backup-store";
import { newHabit } from "../data/defaults";
import { documentName } from "../data/document";
import type { DayRecord, HabitRecord, Records } from "../data/records";
import { createStore } from "../data/store";
import { emptyRecords } from "../data/wire";
import { starterHabits } from "../habit/starters";
import { balanceOf } from "../shop/wallet";

function check(ok: boolean, message: string) {
  if (!ok) throw message;
}

function same(what: string, found: string, wanted: string) {
  if (found !== wanted) {
    let at = 0;
    while (found.charAt(at) === wanted.charAt(at)) at++;
    const from = Math.max(0, at - 80);
    throw (
      what +
      ": " +
      found.slice(from, at + 160) +
      "\n  instead of " +
      wanted.slice(from, at + 160)
    );
  }
}

const run = String(Date.now());
const files = workspace("habits-backup-check");
const folder = "habits/";
const time = 1766400000;
let profiles = 0,
  writes = 0;

type Store = Pick<ReturnType<typeof createStore>, "read" | "commit">;

/** One profile of its own; with an owner it is a device of that account. */
class Profile {
  storage: DocumentStorage;
  scoped: DocumentStorage;
  store: Store;
  account: ReturnType<typeof createAccountStore> | undefined;
  backup: HabitsBackupAccess;
  open = true;

  /** How often the document was written. */
  written = 0;

  /** AGAIN opens the data of another profile, as after a restart. */
  constructor(owner = "", fresh = false, again?: Profile) {
    const files =
      again?.storage ?? documents("habits-backup-" + run + "-" + String(++profiles));
    this.storage = {
      ...files,
      writeIf: (name, text, expected) => {
        this.written++;
        return files.writeIf(name, text, expected);
      }
    };
    const scope = { owner, node: "https://fixture.invalid" };
    this.scoped = owner === "" ? this.storage : accountDocuments(this.storage, scope);
    this.account = owner === "" ? undefined : createAccountStore(this.storage, scope);
    this.store = this.account ?? createStore(this.storage);
    this.backup = createHabitsBackup({
      ...createBackupStore(this.scoped, owner !== "", owner !== ""),
      current: () => this.open
    });
    if (fresh) {
      this.save((rows) => rows.habits.push(...starterHabits(0)));
    }
  }
  get records(): Records {
    return this.store.read().records;
  }
  get bytes(): string {
    return this.scoped.read(documentName).text;
  }
  save(change: (rows: Records) => void) {
    const rows = emptyRecords("");
    rows.initialized = true;
    change(rows);
    const receipt = this.store.commit({
      base: this.records.revision,
      id: "write-" + String(++writes),
      records: rows
    });
    check(receipt.status === "ok", "saved: " + receipt.status);
    const write = receipt.write;
    for (let i = 0; i < 100000 && write !== undefined && !write.done(); i++) {
      check(!write.failed() && !write.conflict(), "saved for good");
    }
    // As the app does after each save.
    this.store.read();
  }
  habit(id: string): HabitRecord | undefined {
    return this.records.habits.find((row) => row.id === id);
  }
  day(id: string, date: number): DayRecord | undefined {
    return this.records.days.find(
      (row) => row.habit_id === id && row.local_date === date
    );
  }
  text(): string {
    let text = "";
    const job = this.backup.write({ writestr: (_name, data) => (text = data) }, folder);
    check(job.step() === "done", "written");
    return text;
  }
  export(name: string) {
    const zip = create(files.root(), name);
    const job = this.backup.write(zip, folder);
    check(job.step() === "done", "exported");
    zip.close();
  }
  import(backup: HabitsBackup, restore = false): HabitsImport {
    const job = this.backup.add(backup, restore);
    check(finish(job) === "done", "imported");
    return job;
  }
}

function finish(job: HabitsImport): string {
  let state = job.step();
  for (let i = 0; i < 1000000 && state === "working"; i++) state = job.step();
  return state;
}

function read(name: string, by: Profile): HabitsBackup {
  const archive = open(files.root(), name);
  const backup = by.backup.read(archive, folder);
  archive.close();
  if (backup === undefined) throw "read " + name;
  return backup;
}

function day(id: string, date: number, count: number, updated: number): DayRecord {
  return {
    habit_id: id,
    local_date: date,
    completed: count > 0,
    count,
    session_count: 0,
    updated_at: updated,
    completion_minute: count > 0 ? 480 : 0
  };
}

/** Something of everything: own habits, an archived and a deleted one, a changed one of
    the beginning, notes, rewards, coins, the change log and settings. */
function fill(profile: Profile) {
  profile.save((rows) => {
    const water = starterHabits(0)[3];
    rows.habits.push(
      {
        ...water,
        name: "Wasser 💧",
        counter_enabled: true,
        counter_target: 8,
        sort_order: 1,
        coins_from: 20251101,
        updated_at: time
      },
      {
        ...newHabit("habit-read", 'Read "a lot"\nevery day', 0),
        description: "Zeile 1\nZeile 2, mit Komma",
        questions: [
          {
            id: 7,
            answer_type: 1,
            text: "What?",
            goal: { kind: 0, low: 0, high: 0 }
          }
        ],
        linked_targets: ["shovey/play"],
        coins_from: 20251101,
        updated_at: time + 1
      },
      {
        ...newHabit("habit-old", "Archived", 2),
        deactivated: true,
        coins_from: 20251101,
        updated_at: time + 2
      },
      {
        ...newHabit("habit-gone", "Gone", 3),
        coins_from: 20251101,
        updated_at: time + 3,
        deleted_at: time + 3
      }
    );
    for (let i = 0; i < 30; i++) {
      rows.days.push(day("water", 20251201 + i, i % 9, time + i));
      rows.days.push(day("habit-read", 20251201 + i, i % 2, time + i));
    }
    rows.days.push(day("habit-gone", 20251201, 1, time));
    rows.entries.push({
      id: "entry-1",
      habit_id: "habit-read",
      local_date: 20251202,
      started_at: time,
      ended_at: 0,
      start_minute: 600,
      answers: [{ id: 7, answer_type: 1, question: "What?", value: "Ein Buch über Ä" }],
      updated_at: time + 5,
      deleted_at: 0
    });
    rows.changes.push({
      id: "change-1",
      habit_id: "habit-read",
      changed_at: time,
      kind: 1,
      question: 0,
      question_text: "",
      old_value: "",
      new_value: "Read",
      updated_at: time,
      deleted_at: 0
    });
    rows.rewards.push({
      id: "reward-1",
      name: "Cinema",
      price: 20,
      icon: 3,
      updated_at: time,
      deleted_at: 0
    });
    rows.wallet.push({
      id: "coins-1",
      kind: 1,
      reward_id: "reward-1",
      name: "Cinema",
      coins: 20,
      at: time,
      local_date: 20251203,
      updated_at: time,
      deleted_at: 0
    });
    rows.settings.push(
      { key: "habit_shop_borrow_limit", value: "30", updated_at: time },
      { key: "habits_name_width", value: "210", updated_at: time },
      { key: "habit_language", value: "de", updated_at: time }
    );
  });
}

// ---- One person, one device ----

const one = new Profile();
fill(one);
one.export("one.zip");
const text = one.text(),
  backup = read("one.zip", one);
check(
  JSON.stringify(one.backup.count()) === '{"habits":3,"days":60}',
  "count " + JSON.stringify(one.backup.count())
);
check(!text.includes("habit-gone") && !text.includes("habit_language"), "left out");
check(text.includes('"deactivated":true'), "archived habits are in it");

const two = new Profile("", true);
const first = two.import(backup);
check(
  JSON.stringify(first.added) === '{"habits":3,"days":60,"deleted":0}',
  "added " + JSON.stringify(first.added)
);
same("the same content", two.text(), text);
check(two.records.habits.length === 3, "no unasked habits stay");
check(balanceOf(two.records) === balanceOf(one.records), "the same coins");

const before = two.bytes;
for (const restore of [false, true]) {
  const again = two.import(backup, restore);
  check(again.added.habits + again.added.days === 0, "twice adds nothing");
  same("twice changes nothing", two.bytes, before);
}
print("PASS habits come back whole from their file");

// ---- Joined with what is here ----

const used = new Profile("", true);
used.save((rows) => {
  rows.days.push(day("water", 20251201, 5, time + 100));
  rows.days.push(day("reading", 20251202, 1, time + 100));
  rows.habits.push({
    ...newHabit("habit-read", "Read more", 0),
    updated_at: time + 200
  });
  rows.settings.push({
    key: "habits_name_width",
    value: "300",
    updated_at: time + 200
  });
});
used.import(backup);
check(used.habit("water")?.counter_target === 8, "an untouched habit takes the file's");
check(used.habit("reading") !== undefined, "used habits stay");
check(used.habit("habit-read")?.name === "Read more", "a newer name stays");
check(used.day("water", 20251201)?.count === 5, "a newer day stays");
check(used.day("water", 20251203)?.count === 2, "the other days come");
check(
  used.records.settings.find((row) => row.key === "habits_name_width")?.value === "300",
  "a newer setting stays"
);

const older = new Profile();
fill(older);
older.save((rows) => rows.days.push(day("water", 20251205, 1, time - 500)));
older.save((rows) => rows.days.push(day("water", 20251206, 1, time + 500)));
older.import(backup);
check(older.day("water", 20251205)?.count === 4, "an older day takes the file's");
check(older.day("water", 20251206)?.count === 1, "a newer one doesn't");
print("PASS newer entries stay, everything else comes in");

// ---- Deleted since ----

const removed = new Profile();
fill(removed);
const coins = balanceOf(removed.records),
  gone = Math.floor(Date.now() / 1000) - 60;
let kept = 0;
removed.save((rows) => {
  const habit = removed.habit("water") as HabitRecord,
    others = copyObject(removed.records) as Records;
  others.habits = others.habits.filter((row) => row.id !== "water");
  kept = Math.floor((coins - balanceOf(others)) / 2);
  rows.habits.push({ ...habit, updated_at: gone, deleted_at: gone });
  rows.entries.push({
    ...removed.records.entries[0],
    updated_at: gone,
    deleted_at: gone
  });
  rows.wallet.push({
    id: "kept-1",
    kind: 2,
    reward_id: "",
    name: habit.name,
    coins: kept,
    at: gone,
    local_date: 20251220,
    updated_at: gone,
    deleted_at: 0
  });
});
check(kept > 0 && balanceOf(removed.records) >= coins - 1, "coins of a deleted habit");
check(removed.backup.plan(backup, false)?.deleted === 2, "two are known as deleted");
const quiet = removed.bytes;
removed.import(backup);
same("deleted ones stay away", removed.bytes, quiet);
const back = removed.import(backup, true);
check(back.added.deleted === 2 && back.added.habits === 1, "both return on request");
check(removed.habit("water")?.deleted_at === 0, "the habit is here again");
check((removed.habit("water")?.updated_at ?? 0) > gone, "as a new change");
check(balanceOf(removed.records) === coins, "its coins count once");
print("PASS deleted habits stay away or return with their coins counted once");

// ---- Damaged, foreign, interrupted ----

function refused(name: string, content: string) {
  const zip = create(files.root(), "bad.zip");
  zip.writestr(folder + "habits.json", content);
  zip.close();
  const archive = open(files.root(), "bad.zip");
  check(one.backup.read(archive, folder) === undefined, "refused: " + name);
  archive.close();
}
refused("cut", text.slice(0, text.length - 40));
refused("newer version", text.replace('"version": 1', '"version": 2'));
refused("no list", text.replace('"wallet": [', '"wallets": ['));
refused("text for a number", text.replace('"count":3', '"count":"3"'));
refused("impossible date", text.replace("20251204", "20251304"));
refused("time", text.replace('"updated_at":' + String(time), '"updated_at":-5'));
refused("the same twice", text.replace('"habit-old"', '"habit-read"'));
refused("empty", "");
refused("foreign", '{"version":1}');

const victim = new Profile("", true);
const untouched = victim.bytes;
const stopped = victim.backup.add(backup, false);
stopped.step();
stopped.stop();
check(finish(stopped) === "failed" && victim.bytes === untouched, "given up");
const switched = victim.backup.add(backup, false);
switched.step();
victim.open = false;
check(finish(switched) === "failed" && victim.bytes === untouched, "another profile");
victim.open = true;
const conflict = victim.backup.add(backup, false);
conflict.step();
victim.save((rows) => rows.days.push(day("reading", 20251211, 1, time)));
check(finish(conflict) === "done", "something was saved in between");
check(
  victim.day("reading", 20251211)?.count === 1 &&
    victim.day("water", 20251203)?.count === 2,
  "both are there"
);
// A Cancel while a conditional write is outstanding must prevent a new
// attempt if that write conflicts. A committed write still settles whole.
const cancelledConflictProfile = new Profile();
const cancelledBytes = cancelledConflictProfile.bytes;
let attempted = false;
let reportsConflict = false;
const conflictStorage = {
  ...cancelledConflictProfile.scoped,
  writeIf: () => {
    attempted = true;
    return { done: () => false, failed: () => false, conflict: () => reportsConflict };
  }
};
const pendingConflict = createBackupStore(conflictStorage, false, false).add(
  backup,
  false
);
for (let i = 0; i < 100000 && !attempted; i++) pendingConflict.step();
check(attempted, "pending conditional write submitted");
pendingConflict.stop();
reportsConflict = true;
check(pendingConflict.step() === "failed", "cancelled conflict never retries");
same(
  "cancelled conflict preserves data",
  cancelledConflictProfile.bytes,
  cancelledBytes
);
print("PASS a damaged or interrupted import changes nothing");

// ---- Between the devices of an account ----

interface Row extends RemoteWrite {
  version: number;
}
let server: Record<string, Row> = {},
  version = 1;

/** Returns the number of rounds. LOST of them never get an answer. */
function sync(device: Profile, lost = 0): number {
  const store = device.account as ReturnType<typeof createAccountStore>;
  for (let i = 0; i < 1000; i++) {
    const started = store.startSync(),
      exchange = started.exchange;
    if (exchange === undefined) throw "no exchange: " + started.status;
    const request = exchange.request();
    for (const write of request.writes) {
      const key = write.collection + " " + write.id,
        old = server[key];
      if (old === undefined || write.updated_at >= old.updated_at) {
        server[key] = {
          collection: write.collection,
          id: write.id,
          document: write.document,
          updated_at: write.updated_at,
          deleted_at: write.deleted_at,
          version: ++version
        };
      }
    }
    if (request.writes.length > 0 && lost-- > 0) continue;
    const records: RemoteWrite[] = Object.keys(server)
      .map((key) => server[key])
      .filter((row) => row.version > request.since)
      .map(({ collection, id, document, updated_at, deleted_at }) => ({
        collection,
        id,
        document,
        updated_at,
        deleted_at
      }));
    for (let at = 0; at === 0 || at < records.length; at += 128) {
      const next = records[at + 128];
      const staged = exchange.stage(exchange.request().cursor, {
        version,
        cursor:
          next === undefined
            ? ""
            : JSON.stringify({ version, collection: next.collection, id: next.id }),
        records: records.slice(at, at + 128)
      });
      check(staged === "ok", "page accepted: " + staged);
    }
    let status = exchange.finish();
    // By time, not by turns: a busy computer needs longer for a write.
    const until = Date.now() + 20000;
    while (status === "pending" && Date.now() < until) status = exchange.finish();
    check(status === "ok", "sync finished: " + status);
    if (store.uploads(1).writes.length === 0 && i > 0) return i + 1;
  }
  throw "never done";
}

function count(device: Profile, by: number) {
  const old = device.day("water", 20251223),
    now = (old === undefined ? 0 : old.count) + by;
  device.save((rows) =>
    rows.days.push({
      ...(old ?? day("water", 20251223, 0, 0)),
      count: now,
      completed: now > 0,
      updated_at: Math.floor(Date.now() / 1000)
    })
  );
}

const phone = new Profile("made-up-1");
fill(phone);
for (let i = 0; i < 3; i++) count(phone, 1);
const counted = phone.day("water", 20251223)?.count ?? 0;
phone.export("phone.zip");
const saved = read("phone.zip", phone);
check(!phone.text().includes(String(parseDevice(phone))), "the device's own id stays");
sync(phone);

function parseDevice(profile: Profile): unknown {
  const parsed = parseJson(profile.bytes).value as Record<string, unknown>;
  return JSON.stringify({ device: parsed.device });
}

// Imported before the first sync, and counted on: nothing is there twice.
const tablet = new Profile("made-up-1");
tablet.import(saved);
same("a second device has the same", tablet.text(), phone.text());
count(tablet, 1);
sync(tablet);
sync(phone);
check(
  tablet.day("water", 20251223)?.count === counted + 1 &&
    phone.day("water", 20251223)?.count === counted + 1,
  "a day counted on both isn't doubled: " +
    String(tablet.day("water", 20251223)?.count) +
    " and " +
    String(phone.day("water", 20251223)?.count) +
    " instead of " +
    String(counted + 1)
);

// This archive already includes both devices' increments. Restoring it on
// either contributor or a new device must preserve the same total after sync.
phone.export("both.zip");
const both = read("both.zip", phone);
const restored = new Profile("made-up-1");
for (const device of [restored, phone, tablet]) {
  device.import(both);
  check(device.day("water", 20251223)?.count === counted + 1, "combined total");
  const original = device.bytes;
  device.import(both);
  same("combined counts are idempotent", device.bytes, original);
  sync(device);
}
for (const device of [phone, tablet, restored]) {
  sync(device);
  check(device.day("water", 20251223)?.count === counted + 1, "total after sync");
}
print("PASS combined counts on both devices and a fresh profile");

// A lost reply, a local increment and a remote increment while the import
// holds an older snapshot. A retry must keep both the new row and both edits.
const interrupted = restored.backup.add(history(2, 260), false);
check(
  interrupted.step() === "working" && interrupted.step() === "working",
  "partial merge"
);
count(phone, 1);
sync(phone, 1);
count(restored, 1);
count(restored, 1);
sync(restored, 1);
check(finish(interrupted) === "done", "retry after sync");
restored.import(both);
sync(restored);
sync(phone);
for (const device of [restored, phone, tablet, restored]) {
  sync(device);
  check(
    device.day("water", 20251223)?.count === counted + 4,
    "interrupted edits " + JSON.stringify(device.day("water", 20251223))
  );
  check(device.day("habit-0", 20240101)?.count === 1, "import after sync");
}
print("PASS interrupted sync and import preserve concurrent counts");

// An old backup never outranks what the account got since.
phone.save((rows) =>
  rows.habits.push({
    ...(phone.habit("habit-read") as HabitRecord),
    name: "Renamed since",
    updated_at: Math.floor(Date.now() / 1000)
  })
);
sync(phone);
const third = new Profile("made-up-1");
third.import(saved);
sync(third);
sync(phone);
check(
  phone.habit("habit-read")?.name === "Renamed since" &&
    third.habit("habit-read")?.name === "Renamed since",
  "the newer name wins everywhere"
);

// Into another account: everything is uploaded and arrives on its other device.
server = {};
version = 1;
const other = new Profile("made-up-2");
sync(other);
other.import(backup);
sync(other);
const friend = new Profile("made-up-2");
sync(friend);
check(friend.records.days.length === 60, "the days are on the other device");
check(friend.habit("water")?.counter_target === 8, "so are the habits");
check(balanceOf(friend.records) === balanceOf(other.records), "and the coins");
print("PASS between the devices of an account");

// ---- Thousands of days, killed and unanswered ----

function history(habits: number, length: number): Records {
  const records = emptyRecords("");
  records.initialized = true;
  for (let i = 0; i < habits; i++) {
    const id = "habit-" + String(i);
    records.habits.push({
      ...newHabit(id, "Habit " + String(i), i),
      coins_from: 20240101,
      updated_at: time
    });
    for (let j = 0; j < length; j++) {
      const at = new Date(Date.UTC(2024, 0, 1 + j));
      const date =
        at.getUTCFullYear() * 10000 + (at.getUTCMonth() + 1) * 100 + at.getUTCDate();
      records.days.push(day(id, date, 1 + ((i + j) % 3), time + j));
    }
  }
  return records;
}

server = {};
version = 1;
const thousands = history(4, 730);
let mobile = new Profile("made-up-4");
sync(mobile);
for (let steps = 1; steps <= 3; steps++) {
  const killed = mobile.backup.add(thousands, false);
  for (let i = 0; i < steps; i++) killed.step();
  mobile = new Profile("made-up-4", false, mobile);
  const found = mobile.records.days.length;
  check(found === 0, "a killed import leaves nothing: " + String(found));
}
mobile.import(thousands);
mobile = new Profile("made-up-4", false, mobile);
check(mobile.records.days.length === 2920, "all days after a restart");
mobile.written = 0;
const rounds = sync(mobile, 5);
check(mobile.written <= rounds, "one write in a round: " + String(mobile.written));
print("2,924 records in " + String(rounds) + " rounds");
const laptop = new Profile("made-up-4");
sync(laptop);
same("all of them on the other device", laptop.text(), mobile.text());
mobile.import(thousands);
check(mobile.account?.uploads(1).writes.length === 0, "nothing goes up twice");
print("PASS thousands of days, killed and unanswered");

// Restoring many deletion coin events yields without counting their earnings
// twice. Other wallet entries remain untouched.
const coinHistory = history(1, 1),
  coinBackup = history(1, 1);
coinHistory.habits[0] = {
  ...coinHistory.habits[0],
  deleted_at: time + 1,
  updated_at: time + 1
};
for (let i = 0; i < 2000; i++)
  coinHistory.wallet.push({
    id: "coin-" + String(i),
    kind: 2,
    reward_id: "",
    name: coinHistory.habits[0].name,
    coins: 1,
    at: i < 1000 ? time + 1 : time,
    local_date: 20240101,
    updated_at: time + 1,
    deleted_at: 0
  });
const coinMerge = startBackupMerge(coinHistory, coinBackup, true, false, time + 2);
let coinStatus = coinMerge.step(),
  coinSteps = 1;
while (coinStatus === "working") {
  coinStatus = coinMerge.step();
  coinSteps++;
}
check(coinStatus === "done" && coinSteps > 4, "coin restoration yields");
check(
  coinMerge.result.changed.wallet.length === 1000,
  "only matching deletion coins removed"
);
check(
  coinHistory.wallet.every((row) => row.deleted_at === 0),
  "coin source immutable"
);
check(
  coinMerge.result.records.wallet.filter((row) => row.deleted_at === 0).length === 1000,
  "other coins retained"
);
print("PASS large wallet restoration preserves unrelated coins");

// Encoding must preserve every collection and unknown document fields while
// escaping the records string and the already serialized queue payloads once.
const encodedRows = copyObject(backup) as Records;
encodedRows.entries = [];
for (let i = 0; i < 1200; i++)
  encodedRows.entries.push({
    ...backup.entries[0],
    id: "encoded-" + String(i)
  });
const encodedDocument = {
  version: 1,
  records: "",
  receipts: {},
  future: { quoted: '"\\\n[},]' },
  outbox: {
    version: 1,
    next: 1201,
    writes: encodedRows.entries.map((row, i) => ({
      sequence: i + 1,
      collection: "habit-entries",
      id: row.id,
      document: JSON.stringify(row)
    }))
  }
};
const encodeParts = backupEncoder(encodedDocument, encodedRows);
let encodedText = encodeParts(),
  encodeTurns = 1;
while (encodedText === undefined && encodeTurns++ < 10000) encodedText = encodeParts();
check(encodedText !== undefined && encodeTurns > 10, "all collections encode in steps");
const encodedValue = parseJson(encodedText ?? "").value as Record<string, unknown>;
for (const key of Object.keys(encodedDocument)) {
  same(
    "encoded document " + key,
    JSON.stringify(encodedValue[key]),
    JSON.stringify((encodedDocument as Record<string, unknown>)[key])
  );
}
const encodedRecords = parseJson(encodedDocument.records).value as Records;
for (const group of Object.keys(encodedRows)) {
  same(
    "encoded field " + group,
    JSON.stringify(encodedRecords[group]),
    JSON.stringify(encodedRows[group])
  );
}
print("PASS chunked encoding preserves records and future fields");

// Arbitrary JSON whitespace, strings containing punctuation, and records
// spanning a scan boundary must produce the same result as the v1 writer.
const formatted = history(2, 260);
formatted.habits[0].description =
  'quotes " and slash \\ and comma, [brackets]\n' + "x".repeat(40000);
function decoded(content: string): Records | undefined {
  const reader = startBackupRead(content);
  if (reader === undefined) return undefined;
  let state = reader.step();
  for (let i = 0; i < 100000 && state === "working"; i++) state = reader.step();
  return state === "done" ? reader.records : undefined;
}
const standard = writeHabitsBackup(formatted),
  parsedStandard = parseJson(standard).value as Records;
for (const layout of [
  JSON.stringify(parsedStandard),
  JSON.stringify(parsedStandard, undefined, 2),
  standard.replace(/\n/g, "\r\n")
]) {
  const records = decoded(layout);
  check(records !== undefined, "reformatted file accepted");
  if (records !== undefined)
    same("reformatted records", writeHabitsBackup(records), standard);
}
const shuffled = {
  settings: parsedStandard.settings,
  wallet: parsedStandard.wallet,
  rewards: parsedStandard.rewards,
  changes: parsedStandard.changes,
  entries: parsedStandard.entries,
  days: parsedStandard.days,
  habits: parsedStandard.habits,
  version: 1
};
const shuffledRead = decoded(JSON.stringify(shuffled));
check(
  shuffledRead !== undefined && shuffledRead.days.length === 520,
  "property order independent"
);
for (const broken of [
  standard.replace('"days": [', '"days": [, '),
  standard.replace('],\n"entries"', ',],\n"entries"'),
  standard.replace('"version": 1', '"version": 1,'),
  standard.slice(0, -2) + ",}",
  standard + "{}",
  "\u00a0" + standard,
  standard.replace('"wallet": [', '"wallet": [\v'),
  standard.replace('"version": 1', '"version": 1, "version": 1'),
  standard.replace('"version": 1', '"version": 1, "extra": [1,]')
])
  check(decoded(broken) === undefined, "invalid JSON refused");
const duplicate = parseJson(standard).value as Records;
duplicate.days[510] = duplicate.days[0];
check(decoded(JSON.stringify(duplicate)) === undefined, "duplicate across batches");
check(decoded(standard.slice(0, -3)) === undefined, "truncated after history");
print("PASS formatted JSON, long escaped strings and duplicate detection");

// ---- 60 habits with two years ----

const large = history(60, 730);
function timed(what: string, work: () => void) {
  const begun = Date.now();
  work();
  print(what + " " + String(Date.now() - begun) + " ms");
}
function stepped(job: BackupJob & { progress: () => number }) {
  let previous = 0;
  let changes = 0;
  let steps = 0,
    slowest = 0;
  let longest = 0;
  let state = "working";
  while (state === "working") {
    const begun = Date.now();
    state = job.step();
    const elapsed = Date.now() - begun;
    const fraction = job.progress();
    check(fraction >= previous && fraction <= 1, "bounded, nondecreasing progress");
    if (fraction > previous) changes++;
    previous = fraction;
    steps++;
    if (elapsed > 25) print("step " + String(steps) + " took " + String(elapsed));
    if (elapsed > longest) {
      longest = elapsed;
      slowest = steps;
    }
  }
  check(state === "done" && steps > 10, "large job yields");
  check(previous === 1 && changes > 10, "progress follows large batches");
  print(
    "longest step " +
      String(longest) +
      " ms at " +
      String(slowest) +
      " of " +
      String(steps)
  );
}
for (const owner of ["", "made-up-3"]) {
  const big = new Profile(owner),
    empty = new Profile(owner);
  timed(owner + " fill", () => stepped(big.backup.add(large, false)));
  timed("export", () => big.export("large.zip"));
  const archive = open(files.root(), "large.zip");
  const stoppedRead = empty.backup.readJob(archive, folder);
  for (let i = 0; i < 6; i++) check(stoppedRead.step() === "working", "reading");
  stoppedRead.stop();
  check(
    stoppedRead.step() === "failed" && stoppedRead.result() === undefined,
    "cancel read"
  );
  const reader = empty.backup.readJob(archive, folder);
  timed("read", () => stepped(reader));
  archive.close();
  const from = reader.result();
  if (from === undefined) throw "large archive";
  const plan = empty.backup.planJob(from, false);
  timed("plan", () => stepped(plan));
  check(plan.added.days === 43800 && empty.written === 0, "preview only");
  const cancelled = empty.backup.add(from, false);
  for (let i = 0; i < 40; i++) check(cancelled.step() === "working", "joining");
  cancelled.stop();
  check(cancelled.step() === "failed" && empty.written === 0, "cancel merge");
  timed("import", () => stepped(empty.backup.add(from, false)));
  const actual = empty.text();
  const repeated = empty.backup.add(from, false);
  timed("again", () => stepped(repeated));
  check(repeated.added.days === 0 && empty.written === 1, "no repeat write");
  same("60 habits", actual, big.text());
  // Reading the other profile evicts the warm snapshot. Verify the actual
  // serialized records and account queue independently of that cache.
  const reopened = new Profile(owner, false, empty);
  same("durable history", reopened.text(), actual);
  if (owner !== "")
    check(reopened.account?.uploads(1).writes.length === 1, "durable queue");
}
print("PASS 60 habits with two years");
files.close();
