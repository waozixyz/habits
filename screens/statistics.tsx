import { CompletionTrend } from "../statistics/charts";
import { state } from "../state";
import { t } from "../locale";
import { statistics, statisticsWidth, closeStatistics } from "../statistics/state";
import { Figure } from "../statistics/figures";
import { dayCount } from "../statistics/presentation";
import { AnswerSummary, SpanSummary } from "../statistics/answer-summary";
import { HourlyActivity, WeekdayPattern } from "../statistics/distributions";
import { Changes } from "../statistics/changes";
import { HabitBadge } from "../list/habit-row";
import { IconButton } from "../components/icon-button";
import {
  PracticeTime,
  PracticeMood,
  PracticeHolds
} from "../statistics/practice-summary";

const panelGap = 12;

function wide(): boolean {
  return statisticsWidth() >= 730;
}

function activityWidth(): number {
  return wide() ? Math.floor((statisticsWidth() - panelGap) * 0.38) : statisticsWidth();
}

function trendWidth(): number {
  return wide() ? statisticsWidth() - panelGap - activityWidth() : statisticsWidth();
}

function figureWidth(): number {
  const count = statistics().habit ? 3 : 2;
  return Math.floor((statisticsWidth() - (count - 1) * panelGap) / count);
}

function completionValue(): string {
  const { completion, habit } = statistics();
  return habit ? `${completion.done} / ${completion.due}` : String(completion.done);
}

export function Statistics() {
  return (
    <section className="statistics-screen" when={state.screen.value === "statistics"}>
      <div width={statisticsWidth()}>
        <header className="statistics-heading">
          <IconButton
            id="statistics-back"
            icon={21}
            label={() => t(state.locale.value, "back_button")}
            onClick={closeStatistics}
          />
          <h1>{t(state.locale.value, "statistics_title")}</h1>
        </header>
        <div className="statistics-scope">
          {statistics().habit !== undefined ? (
            <HabitBadge habit={() => statistics().habit!} size={34} />
          ) : undefined}
          <p>{statistics().habit?.name ?? t(state.locale.value, "stats_all_habits")}</p>
        </div>
        <div className="statistics-overview">
          <Figure
            width={figureWidth}
            label={() => t(state.locale.value, "stats_last_30_days")}
            value={completionValue}
          />
          <Figure
            when={() => statistics().habit !== undefined}
            width={figureWidth}
            label={() => t(state.locale.value, "stats_current_streak")}
            value={() => dayCount(statistics().completion.current)}
          />
          <Figure
            when={() => statistics().habit !== undefined}
            width={figureWidth}
            label={() => t(state.locale.value, "stats_best_streak")}
            value={() => dayCount(statistics().completion.best)}
          />
          <Figure
            when={() => statistics().habit === undefined}
            width={figureWidth}
            label={() => t(state.locale.value, "tab_habits")}
            value={() => String(statistics().habitCount)}
          />
        </div>
        <div
          className="statistics-layout"
          style={wide() ? "flex-direction:row" : "flex-direction:column"}
        >
          <div width={trendWidth()}>
            <CompletionTrend width={trendWidth} />
          </div>
          <div className="statistics-activity" width={activityWidth()}>
            <HourlyActivity width={activityWidth} />
            <WeekdayPattern width={activityWidth} />
          </div>
        </div>
        {statistics().habit?.span ? <SpanSummary /> : undefined}
        {statistics().habit && statistics().charts.length > 1 ? (
          <AnswerSummary />
        ) : undefined}
        {statistics().practice.linked ? <PracticeTime /> : undefined}
        {statistics().practice.moodTotal > 0 ? <PracticeMood /> : undefined}
        {statistics().practice.hasHolds ? <PracticeHolds /> : undefined}
        <Changes />
      </div>
    </section>
  );
}
