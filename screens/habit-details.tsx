import { state } from "../state";
import { viewport } from "ziran";
import { today } from "ziran/time/time";
import { Icon } from "ziran/icons/icon";
import { t } from "../locale";
import { selected, findHabit, total30 } from "../habit/selectors";
import { changeField, moveHabit, toggleDay } from "../habit/actions";
import { editHabit } from "../editor/state";
import { HistoryCalendar } from "../history/calendar";
import { WeeklyHistory } from "../history/weekly";
import { historyView, positionPending, restorePosition } from "../history/state";
import { openStatistics } from "../statistics/state";
import { IconButton } from "../components/icon-button";
import { returnToList } from "../navigation/overview";
import { HabitBadge } from "../list/habit-row";
import { historyDay } from "../history/days";

export function HabitDetails() {
  return (
    <div
      className="habit-page-layout"
      when={
        state.screen.value === "habit" && findHabit(state.openId.value) !== undefined
      }
    >
      <section
        id="habit-page"
        width={Math.max(0, Math.min(920, viewport().width - 32))}
      >
        <div className="screen-titlebar">
          <IconButton
            id="habit-details-back"
            icon={21}
            label={() => t(state.locale.value, "back_button")}
            onClick={returnToList}
          />
          <p className="habit-page-back-label">{t(state.locale.value, "back_button")}</p>
          <div className="sp" />
          <IconButton
            id="habit-details-edit"
            icon={39}
            label={() => t(state.locale.value, "edit_title")}
            onClick={() => editHabit(state.openId.value)}
          />
          <IconButton
            id="habit-details-statistics"
            icon={106}
            label={() => t(state.locale.value, "statistics_title")}
            onClick={() => openStatistics(state.openId.value)}
          />
        </div>
        <div className="habit-page-identity">
          <HabitBadge habit={selected} size={56} />
          <div className="habit-page-copy">
            <h1>{selected().name}</h1>
            <p when={selected().description !== ""}>{selected().description}</p>
            <p className="habit-page-total">
              {t(state.locale.value, "last_30_days")}: {total30(state.openId.value)}
            </p>
          </div>
        </div>
        <button
          id="habit-today"
          className={
            historyDay(state.openId.value, today()).complete
              ? "mui-tonal habit-page-today"
              : "mui-filled habit-page-today"
          }
          aria-pressed={historyDay(state.openId.value, today()).complete}
          disabled={!historyDay(state.openId.value, today()).enabled}
          onClick={() => toggleDay(state.openId.value, today())}
        >
          <Icon id={() => 6} size={20} />
          <p>{t(state.locale.value, "today_label")}</p>
          <p when={selected().counter_enabled}>
            {historyDay(state.openId.value, today()).count} / {selected().counter_target}
          </p>
          <p when={historyDay(state.openId.value, today()).running}>
            {t(state.locale.value, "span_running")}
          </p>
        </button>
        <div className="habit-page-actions">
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
    </div>
  );
}
