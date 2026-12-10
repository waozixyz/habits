import { signal, viewport } from "ziran";
import { calendarDate, dayOrdinal } from "ziran/time/calendar";
import { dateText, today } from "ziran/time/time";
import { VirtualList } from "ziran/ui/virtual-list";
import { model } from "../data/client";
import type { HabitRecord, Links, Records } from "../data/records";
import { complete, selected } from "../habit/selectors";
import { links } from "../links/client";
import { sessionCounts } from "../links/counts";
import { state } from "../state";
import { t } from "../locale";

interface HistoryRange {
  first: number;
  last: number;
  count: number;
}

let previousRecords: Records | undefined;
let previousLinks: Links | undefined;
let previousHabit: HabitRecord | undefined;
let previousDate = 0;
let cachedRange: HistoryRange = { first: 0, last: 0, count: 0 };
const picked = signal({ habitId: "", ordinal: -1 });

function range(): HistoryRange {
  const records = model.value;
  const linked = links.value;
  const habit = selected();
  const date = today();
  if (
    records === previousRecords &&
    linked === previousLinks &&
    habit === previousHabit &&
    date === previousDate
  ) {
    return cachedRange;
  }

  let first = date;
  let last = 0;
  function include(day: number) {
    if (day >= 19700101 && day <= date && calendarDate(dayOrdinal(day)) === day) {
      first = Math.min(first, day);
      last = Math.max(last, day);
    }
  }
  for (let index = 0; index < records.days.length; index++) {
    const day = records.days[index];
    if (day.habit_id === habit.id) {
      include(day.local_date);
    }
  }
  for (let index = 0; index < records.entries.length; index++) {
    const entry = records.entries[index];
    if (entry.habit_id === habit.id && entry.deleted_at === 0) {
      include(entry.local_date);
    }
  }
  const sessionDates = Object.keys(sessionCounts(linked, habit));
  for (let index = 0; index < sessionDates.length; index++) {
    include(Number(sessionDates[index]));
  }

  const firstOrdinal = dayOrdinal(first);
  cachedRange =
    last === 0
      ? { first: 0, last: 0, count: 0 }
      : {
          first: firstOrdinal,
          last: dayOrdinal(last),
          count: dayOrdinal(last) - firstOrdinal + 1
        };
  previousRecords = records;
  previousLinks = linked;
  previousHabit = habit;
  previousDate = date;
  return cachedRange;
}

function rowSize(): number {
  const narrow = viewport().width <= 640;
  const gap = narrow ? 4 : 6;
  const dot = narrow ? 18 : 22;
  // The detail frame has 32px of outside space and the card has padding and borders.
  const width = Math.min(1044, viewport().width - 32) - (narrow ? 26 : 42);
  return Math.max(1, Math.floor((width + gap) / (dot + gap)));
}

function rowDates(row: number): number[] {
  const dates: number[] = [];
  const { first, last } = range();
  const length = rowSize();
  const start = first + row * length;
  const end = Math.min(start + length - 1, last);
  for (let ordinal = start; ordinal <= end; ordinal++) {
    dates.push(ordinal);
  }
  return dates;
}

function activeDot(): number {
  const selection = picked.value;
  return selection.habitId === state.openId.value &&
    selection.ordinal >= range().first &&
    selection.ordinal <= range().last
    ? selection.ordinal
    : -1;
}

function dotLabel(date: number): string {
  return complete(state.openId.value, date)
    ? `${dateText(date)} · ${t(state.locale.value, "done_button")}`
    : dateText(date);
}

function caption(): string {
  const active = activeDot();
  if (active >= 0) {
    return dotLabel(calendarDate(active));
  }
  const { first, last, count } = range();
  if (count === 0) {
    return "";
  }
  return first === last
    ? dateText(calendarDate(first))
    : `${dateText(calendarDate(first))} – ${dateText(calendarDate(last))}`;
}

function historyDot(ordinal: number) {
  const date = calendarDate(ordinal);
  return (
    <button
      key={ordinal}
      id={`history-dot-${date}`}
      className={
        "detail-dot" +
        (complete(state.openId.value, date) ? " detail-dot-done" : "") +
        (date === today() ? " detail-dot-today" : "")
      }
      aria-label={dotLabel(date)}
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
    <section className="habit-detail-card detail-chronology" when={range().count > 0}>
      <h2>{t(state.locale.value, "stats_daily_completions")}</h2>
      <p className="detail-history-caption" aria-live="polite">
        {caption()}
      </p>
      <VirtualList
        id="habit-history-dots"
        count={() => Math.ceil(range().count / rowSize())}
        rowHeight={26}
        rowKey={(row) => `${state.openId.value}-${range().first}-${rowSize()}-${row}`}
        render={(row) => (
          <div className="detail-dot-row" height={26}>
            {rowDates(row).map(historyDot)}
          </div>
        )}
      />
      <div className="detail-history-legend">
        <div className="detail-legend-item">
          <div className="detail-swatch detail-dot-done" />
          <p>{t(state.locale.value, "done_button")}</p>
        </div>
        <div className="detail-legend-item" when={range().last === dayOrdinal(today())}>
          <div className="detail-swatch detail-dot-today" />
          <p>{t(state.locale.value, "today_label")}</p>
        </div>
      </div>
    </section>
  );
}
