import { print } from "ziran";
import type { ScrollEvent } from "ziran";
import { model } from "../data/client";
import { newHabit } from "../data/defaults";
import { emptyRecords } from "../data/wire";
import { activeRowHeight, listScrolled, retainedRows } from "../list/window";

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
function scrollTo(count: number, top: number): boolean {
  const place = {
    scrollLeft: 0,
    scrollTop: top,
    clientWidth: 360,
    clientHeight: height,
    scrollWidth: 360,
    scrollHeight: count * activeRowHeight
  };
  const event: ScrollEvent = { currentTarget: place, target: place };
  const drawn = listScrolled(event);
  const rows = retainedRows(false, "");
  const end = Math.min(count, Math.ceil((top + height) / activeRowHeight));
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
