import "./heading-width.css";
import { bounds, print, signal, viewport } from "ziran";
import { scrollBy } from "ziran/scroll/index";
import { appearance } from "../app-view";
import { Overview } from "../screens/overview";
import { Statistics } from "../screens/statistics";
import { HabitDetails } from "../screens/habit-details";
import { statistics } from "../statistics/state";
import { state } from "../state";
import { model, readStatus } from "../data/client";
import { emptyRecords } from "../data/wire";
import { emptyDay, newHabit } from "../data/defaults";
import { today } from "ziran/time/time";

function check(ok: boolean, message: string) {
  if (!ok) {
    throw message;
  }
}

function records(count: number) {
  const result = emptyRecords("");
  for (let i = 0; i < count; i++) {
    const habit = newHabit(`fixture-${i}`, `Habit ${i}`, i);
    habit.counter_enabled = true;
    result.habits.push(habit);
  }
  const day = emptyDay("fixture-0", today());
  day.completed = true;
  day.count = 1;
  day.completion_minute = 600;
  result.days.push(day);
  return result;
}

model.value = records(1000);
readStatus.value = "ok";
const wideHeadings = signal(false);
let phase = 0;
let headingTop = 0;
let listTop = 0;
let listHeight = 0;
let scrollStep = 0;

function verify(): boolean {
  if (phase === 0) {
    const root = bounds("screen-overview");
    const list = bounds("habit-drop-list");
    const header = bounds("habit-table-header");
    const measured = bounds("habit-table-viewport");
    const table = bounds("habit-table-content");
    check(measured !== undefined && table !== undefined && measured.width === table.width,
      "first frame uses measured column widths");
    check(
      root !== undefined && root.height === viewport().height,
      "full-height root"
    );
    check(
      list !== undefined && header !== undefined,
      "list and headings exist"
    );
    check(
      list!.y + list!.height <= viewport().height,
      "overflow stays in the screen"
    );
    check(list!.height > 300, "list uses remaining height");
    check(
      bounds("habit-row-fixture-999") === undefined,
      "distant rows are not built"
    );
    const last = Math.ceil(list!.height / 60) - 1;
    check(bounds(`habit-row-fixture-${last}`) !== undefined,
      "first build includes the partially visible bottom row");
    check(bounds("habit-row-fixture-11") === undefined,
      "the fixed controls do not reserve extra rows on first build");
    const cell = bounds("habit-day-fixture-0-0");
    const next = bounds("habit-day-fixture-0-1");
    check(cell !== undefined && cell.height === 48 && cell.width >= 48,
      "a day retains its touch area");
    check(next !== undefined && next.x === cell!.x + cell!.width && next.y === cell!.y,
      "day controls remain aligned");
    headingTop = header!.y;
    listTop = list!.y;
    listHeight = list!.height;
    check(!scrollBy(10, "missing-list"), "missing scroll target is rejected");
    check(!scrollBy(1.5, "habit-drop-list"), "fractional scroll is rejected");
    const previousTop = bounds("habit-active-rows")!.y;
    check(scrollBy(6000, "habit-drop-list"), "targeted list scroll accepted");
    check(
      bounds("habit-active-rows")!.y === previousTop - 6000,
      "next render receives the pending scroll position immediately"
    );
    check(
      bounds("habit-table-header")!.y === headingTop,
      "scroll moves only contents"
    );
    phase++;
    return true;
  }
  if (phase === 1) {
    const top = bounds("habit-active-rows")!.y;
    const first = Math.floor((listTop - top) / 60);
    const row = bounds(`habit-row-fixture-${first}`);
    check(
      row !== undefined && row.y <= listTop && row.y + row.height > listTop,
      "visible row window follows the list offset"
    );
    check(
      bounds("habit-row-fixture-0") === undefined &&
        bounds("habit-row-fixture-999") === undefined,
      "scroll keeps distant rows unbuilt"
    );
    check(
      bounds("habit-table-header")!.y === headingTop,
      "weekday headings stay fixed"
    );
    check(
      bounds("habit-drop-list")!.height === listHeight,
      "scroll keeps list bounds"
    );
    if (scrollStep < 48) {
      const delta = scrollStep++ < 24 ? 24 : -24;
      check(scrollBy(delta, "habit-drop-list"), "consecutive scroll accepted");
      check(
        bounds("habit-active-rows")!.y === top - delta,
        "consecutive scroll keeps immediate geometry"
      );
      return true;
    }
    wideHeadings.value = true;
    model.value = records(2);
    phase++;
    return true;
  }
  if (phase === 2) {
    const headingWidth = bounds("habit-heading-width")!.width;
    const dayWidth = bounds("habit-day-fixture-0-0")!.width;
    check(headingWidth > 48 && dayWidth >= headingWidth,
      `large weekday labels expand the column before paint: ${headingWidth}, ${dayWidth}`);
    wideHeadings.value = false;
    const first = bounds("habit-row-fixture-0");
    const second = bounds("habit-row-fixture-1");
    check(
      first !== undefined && second !== undefined,
      "few habits fit normally"
    );
    check(
      first!.y >= listTop && second!.y + second!.height <= listTop + listHeight,
      "short lists clamp their previous offset"
    );
    check(
      bounds("habit-drop-list")!.height === listHeight,
      "short list fills available height"
    );
    check(
      statistics().trends.length > 0,
      "statistics fixture has measurements"
    );
    state.screen.value = "statistics";
    phase++;
    return true;
  }
  if (phase === 3) {
    check(
      bounds("statistics-measurements") === undefined,
      "measurement block is absent"
    );
    check(
      bounds("statistics-daily") !== undefined,
      "completion section remains"
    );
    check(bounds("statistics-hours") !== undefined, "hourly activity remains");
    state.openId.value = "fixture-0";
    phase++;
    return true;
  }
  if (phase === 4) {
    check(
      bounds("statistics-weekdays") !== undefined,
      "weekday activity remains"
    );
    const fixture = records(1);
    fixture.habits[0].counter_enabled = false;
    fixture.days = [
      { ...emptyDay("fixture-0", 20251231), completed: true },
      { ...emptyDay("fixture-0", 20260107), completed: true }
    ];
    model.value = fixture;
    state.screen.value = "habit";
    state.habitTab.value = "history";
    phase++;
    return true;
  }
  if (phase === 5) {
    check(bounds("habit-page") !== undefined, "actual habit page renders");
    const first = bounds("history-dot-20251231");
    const second = bounds("history-dot-20260101");
    const last = bounds("history-dot-20260107");
    check(
      first !== undefined && second !== undefined && last !== undefined,
      "cross-year recorded range rendered on narrow page"
    );
    check(
      first!.y === second!.y && first!.x < second!.x,
      "dates flow chronologically without year reset"
    );
    check(
      bounds("history-dot-20251230") === undefined &&
        bounds("history-dot-20260108") === undefined &&
        bounds("completion-year") === undefined,
      "no leading or trailing date padding"
    );
    const back = bounds("habit-details-back");
    const checkIn = bounds("habit-today");
    check(
      back !== undefined && back.height <= 48 && checkIn!.height <= 48,
      `back and check-in labels stay on one line: ${back?.height}, ${checkIn?.height}`
    );
    print("PASS Habits layout, row window, fixed headings and Statistics");
    phase++;
  }
  return false;
}

export default (
  <window title="Habits UI tests" w={392} h={760}>
    <main
      id={`screen-${state.screen.value}`}
      className={appearance.className() + " habits" + (wideHeadings.value ? " wide-headings" : "")}
      style={appearance.style() + "padding:0 16px 16px"}
      onFrame={verify}
    >
      {state.screen.value === "overview" ? <Overview /> : undefined}
      {state.screen.value === "statistics" ? <Statistics /> : undefined}
      {state.screen.value === "habit" ? <HabitDetails /> : undefined}
    </main>
  </window>
);
