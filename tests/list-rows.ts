import { print } from "ziran";
import type { ScrollEvent } from "ziran";
import { model } from "../data/client";
import { fromWeekdays, matches, scheduled } from "../habit/schedules";
import { progressPercent } from "../list/presentation";
import { dayRuns, rememberRuns } from "../data/day-runs";
import { mergeRecords } from "../data/merge";
import { ago, complete, count } from "../habit/selectors";
import { emptyDay, newHabit } from "../data/defaults";
import { emptyRecords } from "../data/wire";
import { activeRowHeight, buildRowsAhead, hasDay, listDeadline, listScrolled, listScrollPhase, prepareRows, retainedRows } from "../list/window";

function check(ok: boolean, message: string) {
  if (!ok) throw message;
}

const height = 600;
function fill(count: number) {
  const records = emptyRecords(`rows-${count}`);
  for (let i = 0; i < count; i++) {
    records.habits.push(newHabit(`h${i}`, `Habit ${i}`, i));
  }
  model.value = records;
}

// Returns whether the list needs a new picture, which must show every visible row.
function scrollTo(count: number, top: number, viewportHeight = height): boolean {
  const place = {
    scrollLeft: 0,
    scrollTop: top,
    clientWidth: 360,
    clientHeight: viewportHeight,
    scrollWidth: 360,
    scrollHeight: count * activeRowHeight
  };
  const event: ScrollEvent = { currentTarget: place, target: place };
  const drawn = listScrolled(event);
  const rows = retainedRows(false, "");
  const end = Math.min(count, Math.ceil((top + viewportHeight) / activeRowHeight));
  for (let i = Math.floor(top / activeRowHeight); i < end; i++) {
    check(rows.indexOf(i) >= 0, `row ${i} of ${count} is missing at ${top}`);
  }
  return drawn;
}

for (const count of [5, 60, 200]) {
  fill(count);
  const most = Math.max(0, count * activeRowHeight - height);
  for (const step of [7, 90, 700, 5000]) {
    for (let top = 0; top < most; top += step) scrollTo(count, top);
    for (let top = most; top > 0; top -= step) scrollTo(count, top);
    scrollTo(count, 0);
  }
}

// A released swipe can travel another screen before the next scroll event.
// Catch it, reverse it and jump across a window in either direction.
fill(200);
for (const top of [0, 589, 2304, 1686, 7120, 6991, 11400, 3001, 0]) {
  scrollTo(200, top);
  const ready = retainedRows(false, "");
  const first = Math.max(0, Math.floor((top - height) / activeRowHeight));
  const end = Math.min(200, Math.ceil((top + 2 * height) / activeRowHeight));
  for (let i = first; i < end; i++) {
    check(ready.indexOf(i) >= 0, `fling at ${top} would expose row ${i}`);
  }
  check(ready.length < 70, `too many rows prepared at ${top}`);
}

// Returning to an edge must keep enough rows to reverse a full screen
// without a synchronous refill partway through the next gesture.
for (const count of [60, 200]) {
  fill(count);
  const bottom = count * activeRowHeight - height;
  for (const edge of [0, bottom]) {
    scrollTo(count, bottom / 2);
    scrollTo(count, edge);
    for (let delta = 0; delta <= height; delta += 30) {
      check(!scrollTo(count, edge === 0 ? delta : edge - delta),
        `refill after reversing at ${edge} by ${delta}`);
    }
    check(retainedRows(false, "").length <= 41, "edge exceeds the middle row budget");
  }
}

// A large jump should spend more of the same row budget in the direction
// of travel. A one-pixel correction must not immediately refill again.
fill(200);
scrollTo(200, 0);
scrollTo(200, 6000);
let ready = retainedRows(false, "");
check(ready[0] <= 90 && ready[ready.length - 1] >= 128, "forward reserve");
check(ready.length === 40 && !scrollTo(200, 5999), "forward refill budget");
check(!scrollTo(200, 6480), "forward fling rebuilt with a full screen still mounted");
scrollTo(200, 3000);
ready = retainedRows(false, "");
check(ready[0] <= 31 && ready[ready.length - 1] >= 69, "backward reserve");
check(ready.length === 40 && !scrollTo(200, 3001), "backward refill budget");

check(!scrollTo(200, 2520), "reverse fling rebuilt with a full screen still mounted");

// Within the rows that are there, the window only moves its picture.
fill(200);
scrollTo(200, 3000);
let drawn = 0;
for (let i = 0; i < 20; i++) {
  if (scrollTo(200, 3000 + (i % 2) * 10)) drawn++;
}
check(drawn <= 4, `a list that hardly moves is drawn ${drawn} times`);
check(retainedRows(false, "").length < 70, "a long list isn't built as a whole");
print("PASS no visible row is missing while the list moves");

// A short scroll must not move the prepared window when its idle timer fires.
scrollTo(200, 6000);
check(prepareRows(200, true, true), "initial idle expansion");
const warm = retainedRows(false, "");
for (const top of [6060, 5980, 6300, 5700]) {
  check(!scrollTo(200, top), "short scroll crossed a warm window");
  check(!prepareRows(200, true, true), `idle recentered at ${top}`);
  check(retainedRows(false, "") === warm, "idle replaced prepared rows");
}
check(!scrollTo(200, 6360), "motion reserve depleted too early");
check(prepareRows(200, true, true), "idle did not restore the second screen");
check(!prepareRows(200, true, true), "idle repeated a refill");

// A fast glide can consume the last screen while a warm 60-row window
// is being replaced. Keep enough room for a second fast callback.
for (const direction of [1, -1]) {
  scrollTo(200, 6000);
  prepareRows(200, true, true);
  check(!scrollTo(200, 6000 + direction * 600), "warm window moved too early");
  check(!scrollTo(200, 6000 + direction * 720), "reverse release rebuilt a centered window");
  check(scrollTo(200, 6000 + direction * 960), "late warm-window handoff");
  const moving = retainedRows(false, "");
  check(moving.length <= 60, "handoff exceeded the idle budget");
  const lead = direction === 1 ? moving[moving.length - 1] - 125 : 84 - moving[0];
  check(lead >= 30, "refill shortened the next glide");
  check(!scrollTo(200, 6000 + direction * 961), "handoff immediately repeated");
}

// On the Moto a fast return crossed the centered window while the first
// replacement was building. Keep the lift cheap but start before the last screen.
for (const direction of [1, -1]) {
  scrollTo(200, 6000, 603);
  prepareRows(200, true, true);
  check(!scrollTo(200, 6000 + direction * 720, 603), "Moto refill during release");
  check(scrollTo(200, 6000 + direction * 900, 603), "Moto reversal refill started late");
  check(retainedRows(false, "").length <= 64, "reversal exceeded the warm budget");
}

// A fast release can consume the entire reversal margin during one refill.
// A drag, a slow glide and a change of direction still keep the warm rows.
for (const direction of [1, -1]) {
  scrollTo(200, 6000, 603);
  prepareRows(200, true, true);
  const target = {scrollLeft: 0, scrollTop: 6000, clientWidth: 360, clientHeight: 603,
    scrollWidth: 360, scrollHeight: 12000};
  const sample = {currentTarget: target, target, velocityX: 0, velocityY: 8 * direction, distance: 0};
  check(!listScrollPhase({...sample, phase: "release"}), "release caused a rebuild");
  check(!scrollTo(200, 6000 + direction * 480, 603), "drag rebuilt");
  listScrollPhase({...sample, phase: "glide", velocityY: direction});
  check(!scrollTo(200, 6000 + direction * 600, 603), "slow glide rebuilt");
  check(!listScrollPhase({...sample, phase: "glide"}), "glide callback rebuilt");
  check(!scrollTo(200, 6000 + direction * 540, 603), "opposite movement rebuilt");
  check(scrollTo(200, 6000 + direction * 720, 603), "fast glide waited for the drag threshold");
  check(retainedRows(false, "").length <= 64, "glide exceeded the warm budget");
  listScrollPhase({...sample, phase: "rest"});
}

// The measured return crossed 116px in 17ms and then stalled at the
// boundary. Start on the first partial row, even at a slightly lower speed.
for (const direction of [1, -1]) {
  scrollTo(200, 6000, 603);
  prepareRows(200, true, true);
  const top = 6000 + direction * 600;
  check(!scrollTo(200, top, 603), "drag consumed the glide reserve");
  const target = {scrollLeft: 0, scrollTop: top, clientWidth: 360, clientHeight: 603,
    scrollWidth: 360, scrollHeight: 12000};
  const sample = {currentTarget: target, target, velocityX: 0, velocityY: 6 * direction, distance: 0};
  check(!listScrollPhase({...sample, phase: "glide"}), "lift rebuilt the list");
  check(!scrollTo(200, top, 603), "stationary sample rebuilt the list");
  check(scrollTo(200, top + direction * 24, 603), "first short glide sample was ignored");
  check(!scrollTo(200, top + direction * 140, 603), "immediate second refill");
  check(retainedRows(false, "").length <= 64, "oversized glide window");
  listScrollPhase({...sample, phase: "rest"});
}

// Reproduce a delayed callback with nine rows left at the 603px viewport.
// The previous handoff introduced 27 new rows before showing any of them.
for (const direction of [1, -1]) {
  scrollTo(200, 6000, 603);
  prepareRows(200, true, true);
  const old = retainedRows(false, "");
  const top = direction === 1 ? (old[old.length - 1] + 1 - 9) * 60 - 603 : (old[0] + 9) * 60;
  check(scrollTo(200, top, 603), "late handoff did not start");
  const partial = retainedRows(false, "");
  const added = direction === 1 ? partial[partial.length - 1] - old[old.length - 1] : old[0] - partial[0];
  check(added >= 13 && added <= 16, "late handoff built too many rows or lost its reserve");
  check(scrollTo(200, top + direction * 660, 603), "second stage did not restore the lead");
  const next = retainedRows(false, "");
  check(next.length <= 64 && next.length > partial.length, "second stage did not recover the moving window");
}

// The real return used rows 71 through 134, with 12 rows left when
// scrollTop reached 4980. Even before the glide event, avoid a 27-row build.
for (const speed of [0, -7]) {
  scrollTo(200, 5820, 603);
  prepareRows(200, true, true);
  check(retainedRows(false, "")[0] === 71, "unexpected Moto starting window");
  const target = {scrollLeft: 0, scrollTop: 4980, clientWidth: 360, clientHeight: 603,
    scrollWidth: 360, scrollHeight: 12000};
  const sample = {currentTarget: target, target, velocityX: 0, velocityY: speed, distance: 0};
  listScrollPhase({...sample, phase: speed ? "glide" : "release"});
  check(scrollTo(200, 4980, 603), "missed measured return");
  check(retainedRows(false, "")[0] === (speed ? 58 : 50), "oversized first return batch");
  check(scrollTo(200, 4140, 603), "moving window did not recover");
  const second = retainedRows(false, "")[0];
  check(second === (speed ? 41 : 33), "second batch exceeded 17 new rows");
  // Decelerate through the next two batches and regain the full 39-row lead.
  check(scrollTo(200, (second + 19) * 60, 603), "third batch was late");
  const third = retainedRows(false, "")[0];
  check(third === second - 17, "third batch did not keep pace");
  check(scrollTo(200, (third + 23) * 60, 603), "last batch was late");
  check(retainedRows(false, "")[0] === third + 23 - 39, "moving lead was shortened");
  listScrollPhase({...sample, phase: "rest"});
}

// Replay the first two delayed callbacks of a Moto fling at the top edge.
scrollTo(200, 0);
prepareRows(200, true, true);
check(scrollTo(200, 1860), "missed fast edge refill");
check(retainedRows(false, "").indexOf(70) >= 0, "first replacement ended early");
check(scrollTo(200, 3120), "missed second fast refill");
check(retainedRows(false, "").indexOf(91) >= 0, "second replacement ended early");

// The Moto viewport is 603px tall. The first 64 rows reach offset 3237.
// Leave more than two screens to build the next band, in both directions.
for (const direction of [1, -1]) {
  const edge = direction === 1 ? 0 : 200 * activeRowHeight - 603;
  scrollTo(200, edge, 603);
  prepareRows(200, true, true);
  const start = edge + direction * 1740;
  check(scrollTo(200, start, 603), "refill waited until the two-screen boundary");
  const first = retainedRows(false, "");
  check(first.length <= 64, "moving window exceeded idle capacity");
  check(!scrollTo(200, start + direction * 540, 603), "next refill followed too soon");
  check(scrollTo(200, start + direction * 780, 603), "second refill missed its lead");
  const second = retainedRows(false, "");
  check(second.length <= 64, "second window exceeded idle capacity");
  const advance = direction === 1 ? second[second.length - 1] - first[first.length - 1]
                                  : first[0] - second[0];
  check(advance === 13, "next window shortened the glide");
}

// A quiet host can otherwise sleep through the refill and start it on input.
scrollTo(200, 6420);
buildRowsAhead(1000, false);
check(listDeadline(1000, 2000) === 1150, "missed first settled measurement");
check(listDeadline(1150, 2150) === 1750, "missed idle refill");
check(listDeadline(1150, 1190) === 1190, "delayed unrelated poll");
scrollTo(200, 6480);
buildRowsAhead(1300, false);
check(listDeadline(1450, 2450) === 2050, "movement did not postpone refill");
check(listDeadline(2050, 3050) === 3050, "expired deadline kept waking the host");

// An unscheduled counter is visible even below its completion threshold.
const counter = {
  ...newHabit("counter", "Counter", 0),
  weekdays: 128,
  counter_enabled: true,
  counter_target: 2
};
const start = emptyRecords("start");
start.habits.push(counter);
model.value = start;
function setCount(offset: number, value: number) {
  const change = emptyRecords("change");
  change.days.push({ ...emptyDay(counter.id, ago(offset)), count: value });
  model.value = mergeRecords(model.value, change, "next");
}
function checkDay(offset: number, value: number) {
  check(hasDay(counter, offset) === (value > 0), `visibility at ${offset} for ${value}`);
  check(count(counter.id, ago(offset)) === value, `count at ${offset} for ${value}`);
  check(complete(counter.id, ago(offset)) === (value >= 2), `checkmark at ${offset} for ${value}`);
}
checkDay(0, 0);
checkDay(1, 0);
setCount(1, 2);
checkDay(1, 2);
setCount(0, 1);
checkDay(0, 1);
checkDay(1, 2);
const saved = model.value;
setCount(1, 0);
checkDay(1, 0);
model.value = saved;
checkDay(1, 2);
setCount(0, 2);
setCount(1, 0);
checkDay(0, 2);
checkDay(1, 0);
print("PASS day visibility and checkmarks after edits, rollback and skipped snapshots");

const cold = emptyRecords("cold");
cold.habits.push({ ...counter, weekdays: 127 });
cold.days.push(emptyDay(counter.id, ago(4)), emptyDay(counter.id, ago(1)),
  emptyDay("other", ago(2)), emptyDay("other", ago(3)));
rememberRuns(cold.days, [0, 2]);
check(dayRuns(cold.days)?.newestDate === ago(1), "both orders contribute to latest date");
model.value = cold;
check(progressPercent() === 0, "no check-ins yet today");
setCount(0, 2);
check(progressPercent() === 100, "first edit after old history");
model.value = cold;
check(progressPercent() === 0, "rollback restores cold total");
const present = emptyRecords("present");
present.habits = cold.habits;
present.days.push({ ...emptyDay(counter.id, ago(0)), count: 2 }, emptyDay(counter.id, ago(1)));
rememberRuns(present.days, [0]);
model.value = present;
check(progressPercent() === 100, "today at the descending endpoint counts");
print("PASS progress from mixed history ranges, first edit and rollback");

const weekly = newHabit("week", "Week", 0);
for (const date of [0, 20240229, 20240230, 20240301, 20240302, 20240303, 20240304, 20240305, 20240306]) {
  for (let mask = 0; mask < 256; mask++) {
    weekly.weekdays = mask;
    weekly.schedules = [];
    const rule = fromWeekdays(mask);
    const expected = matches(rule, date);
    check(scheduled(weekly, date) === expected, "weekday mask");
    weekly.schedules = [rule];
    check(scheduled(weekly, date) === expected, "explicit weekly schedule");
  }
}
print("PASS all weekday masks, disabled schedules, leap day and invalid dates");
