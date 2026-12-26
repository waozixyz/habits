import { compactSnapshot } from "../data/compact";
import { parseJson, print } from "ziran";
import { monotonicMilliseconds as clock, now } from "ziran/time/time";
import { emptyDay, newHabit } from "../data/defaults";
import { emptyRecords, validate } from "../data/wire";
import type { Records } from "../data/records";
import { createHabitMetrics } from "../habit/achievements";
import { dateAgo } from "../habit/date";
import { emptyLinks } from "../links/sessions";
import { indexedDay } from "../data/merge";
import { balanceOf } from "../shop/wallet";

function fixture(size: number) {
  const rows = emptyRecords("startup"), stamp = now();
  rows.initialized = true;
  for (let i = 0; i < size; i++) {
    const id = "made" + String(i);
    rows.habits.push(newHabit(id, "Habit", i));
    for (let d = 1; d <= 730; d++) {
      if ((i + d) % 5 < 3) {
        const day = emptyDay(id, dateAgo(20261224, d));
        day.completed = true;
        day.count = 1;
        day.updated_at = stamp - d * 86400;
        day.completion_minute = 600;
        rows.days.push(day);
      }
    }
  }
  return JSON.stringify({ version: 1, records: JSON.stringify(rows), receipts: {} });
}

for (const size of [60, 200]) {
  const text = fixture(size);
  const begin = clock();
  const compact = compactSnapshot(text);
  const start = clock();
  if (!compact) throw "Missed compact day history";
  const compactTotals = createHabitMetrics()(compact.records, emptyLinks());
  const summarized = clock();
  const envelope = parseJson(text);
  const unpacked = clock();
  const parsed = parseJson((envelope.value as { records: string }).records);
  const decoded = clock();
  if (!parsed.ok || !validate(parsed.value, "records")) throw "Invalid fixture";
  const validated = clock();
  const rows = parsed.value as Records;
  const totals = createHabitMetrics()(rows, emptyLinks());
  const counted = clock();
  const row = indexedDay(rows.days, "made0", 20261223);
  const indexed = clock();
  const balance = balanceOf(rows);
  const end = clock();
  if (JSON.stringify(compactTotals) !== JSON.stringify(totals)) throw "Compact awards differ";
  if (!row || totals["habit.completed.count"] !== rows.days.length) throw "Wrong history";
  if (JSON.stringify(compact.records) !== JSON.stringify(rows)) throw "Day records differ";
  print(JSON.stringify({ size, compactMs: start - begin, days: rows.days.length, envelopeMs: unpacked - summarized,
    parseMs: decoded - unpacked, validateMs: validated - decoded, awardsMs: counted - validated,
    indexMs: indexed - counted, walletMs: end - indexed, balance, genericDecodeMs: validated - summarized,
    compactAwardsMs: summarized - start, compactAndAwardsMs: summarized - begin }));
}

// Isolate the two cold overview reads from parsing, awards and rendering.
// An unregistered array of the same row objects exercises the general path.
function overview(rows: Records) {
  const start = clock();
  let hits = 0;
  for (const habit of rows.habits) {
    if (indexedDay(rows.days, habit.id, 20261223)) hits++;
  }
  const indexed = clock();
  const balance = balanceOf(rows);
  const end = clock();
  return { hits, balance, lookupMs: indexed - start, balanceMs: end - indexed };
}

for (const size of [60, 200]) {
  const compact = compactSnapshot(fixture(size));
  if (!compact) throw "Missing compact history";
  const rows = compact.records;
  const plain = { ...rows, days: rows.days.slice(0) };
  const start = clock();
  for (let trial = 0; trial < 100; trial++) {
    for (const habit of rows.habits) {
      if (indexedDay(rows.days, habit.id, 20261224)) throw "Unexpected check-in today";
    }
  }
  const missingToday100Ms = clock() - start;
  const ranges = overview(rows);
  const general = overview(plain);
  if (ranges.hits !== general.hits || ranges.balance !== general.balance) throw "Overview differs";
  print(JSON.stringify({ size, missingToday100Ms, ranges, general }));
}
