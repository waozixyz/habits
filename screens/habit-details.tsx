import { state } from "../state";
import { t } from "../locale";
import { selected, findHabit, total30 } from "../habit/selectors";
import { changeField, moveHabit } from "../habit/actions";
import { editHabit } from "../editor/state";
import { HistoryCalendar } from "../history/calendar";
import { WeeklyHistory } from "../history/weekly";
import { historyView, positionPending, restorePosition } from "../history/state";
import { openStatistics } from "../statistics/state";
import { IconButton } from "../components/icon-button";
import { returnToList } from "../navigation/overview";

export function HabitDetails() {
  return (
    <section
      when={
        state.screen.value === "habit" && findHabit(state.openId.value) !== undefined
      }
    >
      <div className="screen-titlebar">
        <IconButton
          id="habit-details-back"
          icon={21}
          label={() => t(state.locale.value, "back_button")}
          onClick={returnToList}
        />
        <h1>{selected().name}</h1>
        <div className="sp" />
        <IconButton
          id="habit-details-statistics"
          icon={106}
          label={() => t(state.locale.value, "statistics_title")}
          onClick={() => openStatistics(state.openId.value)}
        />
      </div>
      <p>{selected().description}</p>
      <p className="sub">
        {t(state.locale.value, "last_30_days")}: {total30(state.openId.value)}
      </p>
      <div className="row">
        <IconButton
          id="habit-details-edit"
          icon={39}
          label={() => t(state.locale.value, "edit_title")}
          onClick={() => editHabit(state.openId.value)}
        />
        <button
          id="toggle-habit-active"
          className="nav"
          onClick={() => changeField("deactivated", !selected().deactivated)}
        >
          {t(
            state.locale.value,
            selected().deactivated ? "activate_button" : "deactivate_button"
          )}
        </button>
        <button className="nav" onClick={() => moveHabit(state.openId.value, -1)}>
          ↑
        </button>
        <button className="nav" onClick={() => moveHabit(state.openId.value, 1)}>
          ↓
        </button>
      </div>
      <div className="history-tabs">
        <button
          id="history-week-tab"
          className={
            state.habitTab.value === "weekly" ? "history-tab chosen" : "history-tab"
          }
          aria-pressed={state.habitTab.value === "weekly"}
          onClick={() => historyView("weekly")}
        >
          {t(state.locale.value, "focus_week")}
        </button>
        <button
          id="history-calendar-tab"
          className={
            state.habitTab.value === "calendar" ? "history-tab chosen" : "history-tab"
          }
          aria-pressed={state.habitTab.value === "calendar"}
          onClick={() => historyView("calendar")}
        >
          {t(state.locale.value, "focus_calendar")}
        </button>
      </div>
      <div id="history-view">
        <HistoryCalendar />
        <WeeklyHistory />
      </div>
      <div when={positionPending()} onFrame={restorePosition} />
    </section>
  );
}
