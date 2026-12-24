import { print } from "ziran";
import { monotonicMilliseconds } from "ziran/time/time";
import { model } from "../data/client";
import { emptyDay, newHabit } from "../data/defaults";
import { mergeRecords } from "../data/merge";
import { emptyRecords } from "../data/wire";
import { ago, complete } from "../habit/selectors";
import { hasDay } from "../list/window";

// Measure the selectors used to draw one changed HabitRow, excluding the merge.
const habit = newHabit("row", "Row", 0);
const initial = emptyRecords("initial");
initial.habits.push(habit);
model.value = initial;
const on = emptyRecords("on"), off = emptyRecords("off");
on.days.push({ ...emptyDay(habit.id, ago(0)), completed: true, count: 1 });
off.days.push(emptyDay(habit.id, ago(0)));

function draw(columns: number): number {
  let checked = 0;
  for (let offset = 0; offset < columns; offset++) {
    const date = ago(offset);
    if (!hasDay(habit, offset)) throw "missing scheduled day";
    if (complete(habit.id, date)) checked += 1 << offset;
  }
  return checked;
}

for (const columns of [4, 7]) {
  const samples: number[] = [];
  for (let batch = 0; batch < 11; batch++) {
    let elapsed = 0;
    for (let i = 0; i < 1000; i++) {
      const change = i % 2 === 0 ? on : off;
      model.value = mergeRecords(model.value, change, change.revision);
      const start = monotonicMilliseconds();
      const checked = draw(columns);
      elapsed += monotonicMilliseconds() - start;
      if (checked !== (i % 2 === 0 ? 1 : 0)) throw "wrong checkmark";
    }
    if (batch > 0) samples.push(elapsed);
  }
  samples.sort((a, b) => a - b);
  print(`columns=${columns} medianUsPerRow=${(samples[4] + samples[5]) / 2}`);
}
