import { calendarDate, dayOrdinal, weekday } from "ziran/time/calendar";
import { dateText, today } from "ziran/time/time";
import { state } from "../state";
import { t } from "../locale";
import { HistoryDay } from "./day-button";
import { weekOffset } from "./state";

function weekStart(offset: number): number {
  const current = dayOrdinal(today());
  return current - weekday(current) + offset * 7;
}

function weekTitle(offset: number): string {
  const start = weekStart(offset);
  return `${dateText(calendarDate(Math.max(0, start)))} – ${dateText(calendarDate(start + 6))}`;
}

function dates(): number[] {
  const start = weekStart(weekOffset.value);
  const end = Math.min(start + 6, dayOrdinal(today()));
  const days: number[] = [];
  for (let day = Math.max(0, start); day <= end; day++) {
    days.push(calendarDate(day));
  }
  return days;
}

export function WeeklyHistory() {
  return (
    <div id="history-weekly" when={state.habitTab.value === "weekly"}>
      <div className="month-heading">
        <button
          id="previous-week"
          className="history-arrow"
          disabled={weekStart(weekOffset.value) <= 0}
          aria-label={`${t(state.locale.value, "back_button")} · ${weekTitle(weekOffset.value - 1)}`}
          onClick={() => {
            if (weekStart(weekOffset.value) > 0) {
              weekOffset.value--;
            }
          }}
        >
          ‹
        </button>
        <div className="month-title">
          <h2 id="history-week" aria-live="polite">
            {weekTitle(weekOffset.value)}
          </h2>
        </div>
        <button
          id="next-week"
          className="history-arrow"
          disabled={weekOffset.value >= 0}
          aria-label={`${t(state.locale.value, "next_button")} · ${weekTitle(weekOffset.value + 1)}`}
          onClick={() => {
            if (weekOffset.value < 0) {
              weekOffset.value++;
            }
          }}
        >
          ›
        </button>
      </div>
      <div className="history-week-days">
        {dates().map((date) => (
          <HistoryDay date={() => date} calendar={false} />
        ))}
      </div>
    </div>
  );
}
