import { print, parseJson } from 'ziran';
import type { ClickEvent } from 'ziran';
import { monotonicMilliseconds, today } from 'ziran/time/time';
import { documents } from 'ziran/storage/documents';
import type { DocumentStorage, DocumentVersion, DocumentWrite } from 'ziran/storage/documents';
import { prepareHistory } from '../data/snapshot';
import { createStore } from '../data/store';
import {
  commit,
  model,
  patch,
  readStatus,
  settleWrites,
  setRecordStore,
  writeStatus
} from '../data/client';
import { mergeRecords } from '../data/merge';
import type { Commit, Records } from '../data/records';
import type { RecordReceipt, RecordStore } from '../data/contracts';
import { emptyRecords } from '../data/wire';
import { emptyDay, newHabit } from '../data/defaults';
import { documentName } from '../data/document';
import { dayPress } from '../list/day-press';
import { activeRowHeight, listScrolled, retainedRows } from '../list/window';
import { complete } from '../habit/selectors';
import { state } from '../state';
import { notification, refreshNotifications } from '../notifications';

function check(ok: boolean, message: string) {
  if (!ok) throw message;
}

function spin(microseconds: number) {
  const end = monotonicMilliseconds() + microseconds / 1000;
  while (monotonicMilliseconds() < end) {}
}

// Long-history fixture: rows are appended date first, like devices that kept
// recording. Ticking today appends its row at the end of the array.
function fixture(habits: number, days: number): Records {
  const todayDate = today();
  const records = emptyRecords('bench-0');
  for (let h = 0; h < habits; h++) {
    records.habits.push({
      ...newHabit(`bench-${h}`, `Habit ${h}`, h),
      counter_enabled: h === habits - 1,
      counter_target: 10
    });
  }
  let year = 2025,
    month = 1,
    day = 1;
  const lengths = [31, 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31];
  for (let d = 0; d < days; d++) {
    const date = year * 10000 + month * 100 + day;
    for (let h = 0; h < habits; h++) {
      const row = emptyDay(`bench-${h}`, date);
      // Today starts unchecked, so a tap is a check-in and a hold clears it.
      row.completed = !(date === todayDate) && (h + d) % 3 !== 0;
      row.count = row.completed ? 1 : 0;
      row.updated_at = 1735689600 + d * 86400 + h;
      row.completion_minute = 540;
      records.days.push(row);
    }
    day++;
    if (day > lengths[month - 1]) {
      day = 1;
      month++;
      if (month > 12) {
        month = 1;
        year++;
      }
    }
  }
  return records;
}

function median(values: number[]): number {
  const sorted = values.slice().sort((a, b) => a - b);
  return sorted[Math.floor(sorted.length / 2)] ?? 0;
}

function waitSettle(limitMs: number): number {
  const start = monotonicMilliseconds();
  const deadline = start + limitMs;
  while (monotonicMilliseconds() < deadline) {
    if (writeStatus.value !== 'pending') break;
    spin(300);
    settleWrites();
  }
  return monotonicMilliseconds() - start;
}

interface TickResult {
  visible: number;
  finish: number;
}

// A store like the provider's, but its first write stays in flight for a
// known number of polls. The hold wraps writeIf itself, so it is independent
// of how fast the provider finishes the real bytes.
function heldStore(storage: DocumentStorage, polls: number): RecordStore {
  let held = 0;
  const slow: DocumentStorage = {
    ...storage,
    writeIf: (name: string, text: string, expected: DocumentVersion) => {
      const write = storage.writeIf(name, text, expected);
      if (write !== undefined && held++ === 0) {
        let seen = 0;
        return {
          done: () => {
            seen++;
            return seen > polls && write.done();
          },
          failed: () => write.failed(),
          conflict: () => write.conflict()
        };
      }
      return write;
    }
  };
  return createStore(slow);
}

function tickTap(id: string, date: number, decrement: boolean): TickResult {
  check(complete(id, date) === decrement, 'the cell rests in the tap-from state for ' + id);
  const start = monotonicMilliseconds();
  dayPress.click(id, date, { detail: 0 } as ClickEvent);
  const visible = monotonicMilliseconds() - start;
  check(complete(id, date) === !decrement, `the cell shows its tap at once for ${id}`);
  check(dayPress.flush() === false, 'nothing waits while the store is idle');
  waitSettle(30000);
  const finish = monotonicMilliseconds() - start;
  check(writeStatus.value === 'ok', 'the tick settles ok');
  return { visible, finish };
}

// Reads the durable document straight from storage, so a pending write shows
// up as the provider's overlay and a finished write as the durable file.
function storedRows(namespace: string): Records | undefined {
  const contents = documents(namespace).read(documentName);
  if (!contents.ok || contents.missing) return undefined;
  const parsed = parseJson(contents.text);
  if (!parsed.ok) return undefined;
  const body = parsed.value as { records?: string };
  if (typeof body.records !== 'string') return undefined;
  const rows = parseJson(body.records);
  return rows.ok ? (rows.value as Records) : undefined;
}

function counterCount(rows: Records | undefined, id: string, date: number): number {
  const row = rows?.days.find(
    (entry) => entry.habit_id === id && entry.local_date === date
  );
  return row === undefined ? -1 : (row.count as number);
}

// A sweep as list-rows.ts walks the list, timed per picture of the list.
function sweep(count: number): { blanks: number; costs: number[] } {
  const height = 600;
  let blanks = 0;
  const costs: number[] = [];
  function step(top: number) {
    const start = monotonicMilliseconds();
    const place = {
      scrollLeft: 0,
      scrollTop: top,
      clientWidth: 360,
      clientHeight: height,
      scrollWidth: 360,
      scrollHeight: count * activeRowHeight
    };
    listScrolled({ currentTarget: place, target: place });
    const rows = retainedRows(false, '');
    costs.push(monotonicMilliseconds() - start);
    const end = Math.min(count, Math.ceil((top + height) / activeRowHeight));
    for (let i = Math.floor(top / activeRowHeight); i < end; i++) {
      if (rows.indexOf(i) < 0) blanks++;
    }
  }
  const most = Math.max(0, count * activeRowHeight - height);
  for (const size of [90, 700]) {
    for (let top = 0; top < most; top += size) step(top);
    for (let top = most; top > 0; top -= size) step(top);
    step(0);
  }
  return { blanks, costs };
}

const date = today();
const daysPerHabit = 730;
const runs: number[] = [60, 200, 60, 200, 60, 200];

print(
  `BENCH tick-rows habits ${runs.join(',')} x ${daysPerHabit} days, ${runs.length} alternating runs`
);

for (let run = 0; run < runs.length; run++) {
  const count = runs[run];
  const namespace = `habits-bench-ticks-${run}`;
  const storage: DocumentStorage = documents(namespace);
  storage.discard?.('');

  // Seed the whole history through the production commit path once.
  let started = monotonicMilliseconds();
  setRecordStore(createStore(storage));
  const built = fixture(count, daysPerHabit);
  const seed = patch();
  seed.initialized = true;
  seed.habits = built.habits;
  seed.days = built.days;
  const accepted = commit(seed);
  if (!accepted && writeStatus.value !== 'pending') throw 'the seed commit failed';
  waitSettle(600000);
  const seedMs = monotonicMilliseconds() - started;
  check(readStatus.value === 'ok', 'the fixture reads back');
  check(model.value.days.length === count * daysPerHabit, 'the fixture has its rows');
  const documentBytes = documents(namespace).read(documentName).text.length;

  // Evict the one-snapshot process cache. Reopening the same store alone
  // reuses the encoder's snapshot and bypasses the real disk decoder.
  const empty = documents(`habits-bench-evict-${run}`);
  setRecordStore(createStore(empty));
  commit(patch());
  waitSettle(30000);
  check(writeStatus.value === 'ok', 'the other profile was saved');
  setRecordStore(createStore(storage));
  prepareHistory([]);
  check(model.value.days.length === count * daysPerHabit, 'all days reloaded');
  const cold = tickTap('bench-0', date, false);
  tickTap('bench-0', date, true);

  prepareHistory([]);
  let maxSlice = 0;
  let more = true;
  while (more) {
    const slice = monotonicMilliseconds();
    more = prepareHistory(model.value.days);
    maxSlice = Math.max(maxSlice, monotonicMilliseconds() - slice);
  }
  const first = tickTap('bench-0', date, false);
  tickTap('bench-0', date, true);

  // Twelve alternating ticks on one cell, the state each tap must show.
  const visible: number[] = [];
  const finish: number[] = [];
  for (let i = 0; i < 12; i++) {
    const tick = tickTap('bench-0', date, i % 2 === 1);
    visible.push(tick.visible);
    finish.push(tick.finish);
  }

  // First taps on cells the fixture has not touched, the common way to check
  // several habits in one session: each lookup must avoid the long history.
  const crossVisible: number[] = [],
    crossFinish: number[] = [];
  function crossTap(id: string, decrement: boolean) {
    const tick = tickTap(id, date, decrement);
    crossVisible.push(tick.visible);
    crossFinish.push(tick.finish);
  }
  crossTap('bench-1', false);
  crossTap('bench-2', false);
  crossTap('bench-1', true);
  crossTap('bench-2', true);

  // Storage ordering: hold the first tap's write in flight for a known number
  // of polls, so the next two taps queue behind it and must land in order.
  started = monotonicMilliseconds();
  setRecordStore(heldStore(storage, 2));
  check(readStatus.value === 'ok', 'the held store reads back');
  const counter = `bench-${count - 1}`;
  for (let i = 0; i < 3; i++) {
    dayPress.click(counter, date, { detail: 0 } as ClickEvent);
  }
  check(writeStatus.value === 'pending', 'the first tap is still being written');
  check(counterCount(model.value, counter, date) === 1, 'the counter shows its first tap');
  settleWrites(true); // Submit the preview, keeping the receipt in flight.
  check(counterCount(storedRows(namespace), counter, date) === 1, 'a read during the write shows the accepted tap');
  waitSettle(600000);
  for (let i = 0; i < 50 && dayPress.flush(); i++) {
    waitSettle(600000);
  }
  check(writeStatus.value === 'ok', 'queued taps settle');
  check(counterCount(model.value, counter, date) === 3, 'the counter shows all three taps');
  check(counterCount(storedRows(namespace), counter, date) === 3, 'all three counter taps are durable');
  const orderMs = monotonicMilliseconds() - started;

  // A failed save takes its tick back and reports it as a toast.
  started = monotonicMilliseconds();
  const durable = model.value;
  const rejected: DocumentWrite = {
    done: () => false,
    failed: () => true,
    conflict: () => false
  };
  setRecordStore({
    read: () => ({ status: 'ok', records: durable }),
    commit: (change) => ({
      status: 'ok',
      revision: change.id,
      preview: mergeRecords(durable, change.records, change.id),
      write: rejected
    })
  });
  refreshNotifications();
  notification.value = '';
  dayPress.click('bench-1', date, { detail: 0 } as ClickEvent);
  check(complete('bench-1', date), 'the accepted tick shows before the failure');
  settleWrites();
  check(writeStatus.value === 'failed', 'the failed receipt is reported');
  check(!complete('bench-1', date), 'the failed tick is taken back');
  refreshNotifications();
  check((notification.value as string) === 'results_write_failed', 'the failure is a toast: ' + notification.value);
  const rollbackMs = monotonicMilliseconds() - started;

  // Rows sweep with the real store back.
  setRecordStore(createStore(storage));
  check(readStatus.value === 'ok', 'the store reads again');
  const rows = sweep(count);
  print(
    `RUN ${run} habits=${count} documentBytes=${documentBytes} seedMs=${seedMs} ` +
      `coldVisible=${cold.visible} coldFinish=${cold.finish} ` +
      `firstVisible=${first.visible} firstFinish=${first.finish} maxSlice=${maxSlice} ` +
      `tickVisibleMedian=${median(visible)} tickVisibleMax=${Math.max(...visible)} ` +
      `tickFinishMedian=${median(finish)} tickFinishMax=${Math.max(...finish)} ` +
      `crossVisibleMedian=${median(crossVisible)} crossVisibleMax=${Math.max(...crossVisible)} ` +
      `crossFinishMedian=${median(crossFinish)} crossFinishMax=${Math.max(...crossFinish)} ` +
      `orderingMs=${orderMs} rollbackToastMs=${rollbackMs} ` +
      `blankRows=${rows.blanks} rowCostMedian=${median(rows.costs)} rowCostMax=${Math.max(...rows.costs)}`
  );
  storage.discard?.('');
}

print(
  `TARGETS tickVisible<=100ms same and cross cell tickFinish<=200ms blankRows=0 over ${runs.length} alternating runs (${daysPerHabit} days per habit)`
);
print('PASS tick visibility, storage ordering and failure rollback');
