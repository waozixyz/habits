import "../history/detail.css";
import { state } from "../state";
import { viewport } from "ziran";
import { dateText, today } from "ziran/time/time";
import { Icon } from "ziran/icons/icon";
import { t } from "../locale";
import { selected, findHabit, total30 } from "../habit/selectors";
import { dayPress } from "../list/day-press";
import { editHabit } from "../editor/state";
import { HistoryCalendar } from "../history/calendar";
import { HistoryDots } from "../history/dots";
import { WeeklyHistory } from "../history/weekly";
import { historyView, positionPending, restorePosition } from "../history/state";
import { openStatistics, statistics } from "../statistics/state";
import { IconButton } from "../components/icon-button";
import { returnToList } from "../navigation/overview";
import { HabitBadge } from "../list/habit-row";
import { historyDay } from "../history/days";
import { filled } from "ziran/text/format";
import { PracticeActions } from "../links/practice-actions";

const views = [
  { key: "history", label: "profile_progress_title" },
  { key: "calendar", label: "focus_calendar" },
  { key: "weekly", label: "focus_week" }
];

function todayRecord() {
  return historyDay(state.openId.value, today());
}

function Streak(props: { best?: boolean }) {
  const value = () => {
    const completion = statistics().completion;
    return props.best ? completion.best : completion.current;
  };
  return (
    <div className={props.best ? "detail-streak detail-streak-best" : "detail-streak"}>
      <p className="detail-caption">
        {t(
          state.locale.value,
          props.best ? "stats_best_streak" : "stats_current_streak"
        )}
      </p>
      <div className="detail-streak-value">
        <p>
          {filled(
            t(
              state.locale.value,
              value() === 1 ? "stats_day_singular" : "stats_day_plural"
            ),
            value()
          )}
        </p>
        <div className="sp" />
        <Icon id={() => (props.best ? 106 : 96)} size={19} label={() => ""} />
      </div>
    </div>
  );
}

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
        width={Math.max(0, Math.min(1044, viewport().width - 32))}
      >
        <div className="screen-titlebar detail-titlebar">
          <button
            id="habit-details-back"
            className="detail-back mui-text"
            aria-label={t(state.locale.value, "back_button")}
            onClick={returnToList}
          >
            <Icon id={() => 21} size={18} label={() => ""} />
            <p>
              {state.habitReturn.value === "archive"
                ? t(state.locale.value, "back_button")
                : t(state.locale.value, "tab_habits")}
            </p>
          </button>
          <div className="sp" />
          <IconButton
            id="habit-details-edit"
            icon={39}
            label={() => t(state.locale.value, "edit_title")}
            onClick={() => editHabit(state.openId.value)}
          />
          <div when={state.habitTab.value === "history"}>
            <IconButton
              id="habit-details-statistics"
              icon={106}
              label={() => t(state.locale.value, "statistics_title")}
              onClick={() => openStatistics(state.openId.value)}
            />
          </div>
        </div>
        <div className="detail-heading">
          <div className="habit-page-identity">
            <HabitBadge habit={selected} size={52} />
            <div className="habit-page-copy">
              <h1>{selected().name}</h1>
              <p when={selected().description !== ""}>{selected().description}</p>
            </div>
          </div>
          <div className="detail-check-in">
            <p className="detail-caption">
              {t(state.locale.value, "today_label")} · {dateText(today())}
            </p>
            <button
              id="habit-today"
              className={
                todayRecord().complete
                  ? "mui-tonal detail-today"
                  : "mui-filled detail-today"
              }
              aria-pressed={todayRecord().complete}
              disabled={!todayRecord().enabled}
              onPointerDown={(event) =>
                dayPress.start(state.openId.value, today(), event)
              }
              onPointerMove={dayPress.move}
              onPointerUp={dayPress.release}
              onPointerCancel={dayPress.cancel}
              onClick={(event) => dayPress.click(state.openId.value, today(), event)}
              onContextMenu={() => selected().counter_enabled}
            >
              <Icon id={() => 6} size={18} label={() => ""} />
              <p>
                {t(
                  state.locale.value,
                  todayRecord().running
                    ? "span_running"
                    : todayRecord().complete
                      ? "done_button"
                      : selected().counter_enabled || selected().span
                        ? "today_label"
                        : "tracking_check"
                )}
              </p>
              <p when={selected().counter_enabled}>
                {todayRecord().count} / {selected().counter_target}
              </p>
            </button>
          </div>
        </div>
        <div className="detail-streaks" when={state.habitTab.value === "history"}>
          <Streak />
          <Streak best />
        </div>
        <PracticeActions />
        <div className="detail-views">
          {views.map((view) => (
            <button
              id={`history-${view.key === "weekly" ? "week" : view.key}-tab`}
              className="detail-view mui-text"
              key={view.key}
              aria-pressed={state.habitTab.value === view.key}
              onClick={() => historyView(view.key)}
            >
              {t(state.locale.value, view.label)}
            </button>
          ))}
        </div>
        <div id="history-view">
          <div when={state.habitTab.value === "history"}>
            <HistoryDots />
          </div>
          <HistoryCalendar />
          <WeeklyHistory />
        </div>
        <div
          className="habit-detail-card detail-recent"
          when={state.habitTab.value === "history"}
        >
          <h2>{t(state.locale.value, "statistics_title")}</h2>
          <div className="detail-recent-figures">
            <div>
              <p className="detail-figure">{statistics().completion.done}</p>
              <p className="detail-caption">{t(state.locale.value, "last_30_days")}</p>
            </div>
            <div when={selected().counter_enabled}>
              <p className="detail-figure">{total30(state.openId.value)}</p>
              <p className="detail-caption">{t(state.locale.value, "stats_total")}</p>
            </div>
          </div>
        </div>
        <div when={positionPending()} onFrame={restorePosition} />
      </section>
    </div>
  );
}
