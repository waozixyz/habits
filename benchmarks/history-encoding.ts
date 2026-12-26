import { print } from "ziran";
import { monotonicMilliseconds } from "ziran/time/time";
import { compactSnapshot } from "../data/compact";
import { emptyDay, newHabit } from "../data/defaults";
import { encodeHistory, historyThreshold } from "../data/history";
import { mergeRecords } from "../data/merge";
import { snapshotEncoder } from "../data/snapshot";
import { emptyRecords } from "../data/wire";
import { dateAgo } from "../habit/date";

// Hold history length constant to isolate the cost of unchanged habit fields.
for (const count of [60, 200]) {
  const records = emptyRecords("start");
  for (let i = 0; i < count; i++) records.habits.push(newHabit(String(i), "Habit " + i, i));
  for (let i = 0; i < historyThreshold; i++) {
    records.days.push(emptyDay("0", dateAgo(20261225, i)));
  }
  const source = JSON.stringify({ version: 1, receipts: {}, records: JSON.stringify(records) });
  const history = { id: "a".repeat(64), digest: "b".repeat(64), count: historyThreshold,
    positions: [{ at: 0, inserted: false }] };
  const totals = [0, 0, 0, 0, 0, 0];
  for (let run = 0; run < 10; run++) {
    const reference: string[] = [];
    for (const mode of run % 2 ? [1, 0] : [0, 1]) {
      const encode = mode ? snapshotEncoder() : undefined;
      const start = monotonicMilliseconds();
      const next = compactSnapshot(source, encode);
      totals[mode] += monotonicMilliseconds() - start;
      if (!next) throw "Compact validation failed";
      for (let i = 0; i < 11; i++) {
        const patch = emptyRecords("");
        patch.days.push({ ...records.days[0], completed: i % 2 === 0 });
        next.records = mergeRecords(next.records, patch, String(i));
        const before = monotonicMilliseconds();
        const text = encodeHistory(next, history, encode);
        totals[(i ? 4 : 2) + mode] += monotonicMilliseconds() - before;
        if (reference.length === i) reference.push(text);
        else if (reference[i] !== text) throw "Split history bytes differ";
      }
    }
  }
  print(JSON.stringify({ count, validation10: totals.slice(0, 2), first10: totals.slice(2, 4),
    repeat100: totals.slice(4, 6) }));
}
