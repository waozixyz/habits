import { signal, viewport } from "ziran";
import { calendarDate } from "ziran/time/calendar";
import { dateText, today } from "ziran/time/time";
import { VirtualList } from "ziran/ui/virtual-list";
import { model } from "../data/client";
import type { HabitRecord, Links, Records } from "../data/records";
import { selected } from "../habit/selectors";
import { links } from "../links/client";
import { state } from "../state";
import { t } from "../locale";
import { completionYear } from "./state";
import { firstHistoryYear, historyYear, yearCompletions } from "./year";

let previousRecords: Records | undefined;
let previousLinks: Links | undefined;
let previousHabit: HabitRecord | undefined;
let previousDate = 0;
let previousYear = 0;
let cached = { first: 0, done: [] as boolean[] };
const picked = signal({ habitId: "", ordinal: -1 });

function selectedYear(): number {
  const current = historyYear(today());
  return completionYear.value === 0 ? current : Math.min(completionYear.value, current);
}

function changeYear(offset: number) {
  const year = selectedYear() + offset;
  if (year >= firstHistoryYear && year <= historyYear(today())) {
    completionYear.value = year;
    picked.value = { habitId: "", ordinal: -1 };
  }
}

function grid(): { first: number; done: boolean[] } {
  const records = model.value;
  const linked = links.value;
  const habit = selected();
  const date = today();
  const year = selectedYear();
  if (
    records !== previousRecords ||
    linked !== previousLinks ||
    habit !== previousHabit ||
    date !== previousDate ||
    year !== previousYear
  ) {
    cached =
      habit === undefined
        ? { first: 0, done: [] }
        : yearCompletions(records, linked, habit, year, date);
    previousRecords = records;
    previousLinks = linked;
    previousHabit = habit;
    previousDate = date;
    previousYear = year;
  }
  return cached;
}

function rowSize(): number {
  const narrow = viewport().width <= 640;
  const gap = narrow ? 4 : 6;
  const dot = narrow ? 18 : 22;
  // The detail frame has 32px of outside space and the card has padding and borders.
  const width = Math.min(1044, viewport().width - 32) - (narrow ? 26 : 42);
  return Math.max(1, Math.floor((width + gap) / (dot + gap)));
}

function rowSlots(row: number): number[] {
  const slots: number[] = [];
  const length = rowSize();
  const end = Math.min((row + 1) * length, grid().done.length);
  for (let i = row * length; i < end; i++) {
    slots.push(i);
  }
  return slots;
}

function activeDot(): number {
  const selection = picked.value;
  return selection.habitId === state.openId.value ? selection.ordinal : -1;
}

function dotLabel(date: number, done: boolean): string {
  return done
    ? `${dateText(date)} · ${t(state.locale.value, "done_button")}`
    : dateText(date);
}

function caption(): string {
  const { first, done } = grid();
  if (done.length === 0) {
    return "";
  }
  const last = first + done.length - 1;
  const active = activeDot();
  if (active >= first && active <= last) {
    return dotLabel(calendarDate(active), done[active - first]);
  }
  return first === last
    ? dateText(calendarDate(first))
    : `${dateText(calendarDate(first))} – ${dateText(calendarDate(last))}`;
}

function historyDot(slot: number) {
  const { first, done } = grid();
  const ordinal = first + slot;
  const date = calendarDate(ordinal);
  return (
    <button
      key={ordinal}
      id={`history-dot-${date}`}
      className={
        "detail-dot" +
        (done[slot] ? " detail-dot-done" : "") +
        (date === today() ? " detail-dot-today" : "")
      }
      aria-label={dotLabel(date, done[slot])}
      aria-pressed={activeDot() === ordinal}
      onClick={() => {
        picked.value = {
          habitId: state.openId.value,
          ordinal: activeDot() === ordinal ? -1 : ordinal
        };
      }}
    />
  );
}

export function HistoryDots() {
  return (
    <section className="habit-detail-card detail-chronology">
      <h2>{t(state.locale.value, "stats_daily_completions")}</h2>
      <div className="month-heading">
        <button
          id="previous-completion-year"
          className="history-arrow"
          disabled={selectedYear() <= firstHistoryYear}
          aria-label={`${t(state.locale.value, "back_button")} · ${selectedYear() - 1}`}
          onClick={() => changeYear(-1)}
        >
          ‹
        </button>
        <div className="month-title">
          <h2 id="completion-year" aria-live="polite">
            {selectedYear()}
          </h2>
        </div>
        <button
          id="next-completion-year"
          className="history-arrow"
          disabled={selectedYear() >= historyYear(today())}
          aria-label={`${t(state.locale.value, "next_button")} · ${selectedYear() + 1}`}
          onClick={() => changeYear(1)}
        >
          ›
        </button>
      </div>
      <p className="detail-history-caption" aria-live="polite">
        {caption()}
      </p>
      <VirtualList
        id="habit-history-dots"
        count={() => Math.ceil(grid().done.length / rowSize())}
        rowHeight={26}
        rowKey={(row) => `${state.openId.value}-${selectedYear()}-${rowSize()}-${row}`}
        render={(row) => (
          <div className="detail-dot-row" height={26}>
            {rowSlots(row).map(historyDot)}
          </div>
        )}
      />
      <div className="detail-history-legend">
        <div className="detail-legend-item">
          <div className="detail-swatch detail-dot-done" />
          <p>{t(state.locale.value, "done_button")}</p>
        </div>
        <div
          className="detail-legend-item"
          when={selectedYear() === historyYear(today())}
        >
          <div className="detail-swatch detail-dot-today" />
          <p>{t(state.locale.value, "today_label")}</p>
        </div>
      </div>
    </section>
  );
}
