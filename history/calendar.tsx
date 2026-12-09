import { bounds, viewport } from "ziran/ui";
import { monthGrid, monthStart } from "../../../../modules/time/month";
import { today } from "../../../../modules/time/time";
import { state } from "../state";
import { t } from "../locale";
import { filled } from "../../../../modules/text/format";
import { HistoryDay } from "./day-button";
import { selected } from "../habit/selectors";

function monthTitle(offset: number): string {
  const first = monthStart(today(), offset);
  return filled(
    t(state.locale.value, `month_${Math.floor(first / 100) % 100}`),
    Math.floor(first / 10000)
  );
}

function cellWidth(): number {
  const box = bounds("history-calendar");
  return Math.max(1, Math.floor(((box ? box.width : viewport().width - 32) - 36) / 7));
}

export function HistoryCalendar() {
  const weekdays = [
    "day_mon",
    "day_tue",
    "day_wed",
    "day_thu",
    "day_fri",
    "day_sat",
    "day_sun"
  ];
  return (
    <div id="history-calendar" when={state.habitTab.value === "calendar"}>
      <div className="month-heading">
        <button
          id="previous-month"
          className="history-arrow"
          disabled={monthStart(today(), state.monthOffset.value - 1) === 0}
          aria-label={`${t(state.locale.value, "back_button")}: ${monthTitle(state.monthOffset.value - 1)}`}
          onClick={() => {
            state.monthOffset.value--;
          }}
        >
          ‹
        </button>
        <div className="month-title">
          <h2 id="history-month">{monthTitle(state.monthOffset.value)}</h2>
        </div>
        <button
          id="next-month"
          className="history-arrow"
          disabled={state.monthOffset.value >= 0}
          aria-label={`${t(state.locale.value, "next_button")}: ${monthTitle(state.monthOffset.value + 1)}`}
          onClick={() => {
            if (state.monthOffset.value < 0) {
              state.monthOffset.value++;
            }
          }}
        >
          ›
        </button>
      </div>
      <div className="calendar-row calendar-weekdays">
        {weekdays.map((key) => (
          <div width={cellWidth()}>
            <p>{t(state.locale.value, key)}</p>
          </div>
        ))}
      </div>
      {monthGrid(today(), state.monthOffset.value).weeks.map((week, index) => (
        <div className="calendar-row" key={`week-${index}`}>
          {week.map((date, column) => (
            <div
              width={cellWidth()}
              height={selected().counter_enabled ? 56 : 50}
              key={`column-${column}`}
            >
              <div when={date > 0 && date <= today()}>
                <HistoryDay date={() => date} calendar={true} />
              </div>
            </div>
          ))}
        </div>
      ))}
    </div>
  );
}
