import { MeasurementTrends } from "../statistics/measurement-trends";
import { CompletionTrend } from "../statistics/charts";
import { state } from "../state";
import { t } from "../locale";
import { statistics, statisticsWidth } from "../statistics/state";
import { Figure, FigurePair } from "../statistics/figures";
import { dayCount } from "../statistics/presentation";
import { AnswerSummary, SpanSummary } from "../statistics/answer-summary";
import { HourlyActivity, WeekdayPattern } from "../statistics/distributions";
import { Changes } from "../statistics/changes";
import { overview } from "../navigation/overview";
import { HabitBadge } from "../list/habit-row";
import { IconButton } from "../components/icon-button";
import {
  PracticeTime,
  PracticeMood,
  PracticeHolds
} from "../statistics/practice-summary";

export function Statistics() {
  return (
    <section className="statistics-screen" when={state.screen.value === "statistics"}>
      <div width={statisticsWidth()}>
        <IconButton
          id="statistics-back"
          icon={21}
          label={() => t(state.locale.value, "back_button")}
          onClick={overview}
        />
        <div className="statistics-title">
          <div when={statistics().habit !== undefined}>
            <HabitBadge habit={() => statistics().habit!} size={40} />
          </div>
          <h1>
            {statistics().habit
              ? statistics().habit!.name
              : t(state.locale.value, "stats_all_habits")}
          </h1>
        </div>
        <p className="statistics-subtitle">
          {t(state.locale.value, "statistics_title")}
        </p>
        <FigurePair
          firstLabel={() =>
            t(
              state.locale.value,
              statistics().habit ? "stats_current_streak" : "tab_habits"
            )
          }
          first={() =>
            statistics().habit
              ? dayCount(statistics().completion.current)
              : String(statistics().habitCount)
          }
          secondLabel={() => t(state.locale.value, "stats_last_30_days")}
          second={() =>
            statistics().habit
              ? String(statistics().completion.done) +
                "/" +
                String(statistics().completion.due)
              : String(statistics().completion.done)
          }
        />
        {statistics().habit === undefined && statistics().trends.length > 0 ? (
          <MeasurementTrends />
        ) : (
          <CompletionTrend />
        )}
        <HourlyActivity />
        <SpanSummary />
        <PracticeMood />
        <PracticeHolds />
        <WeekdayPattern />
        <PracticeTime />
        <section
          className="statistics-section"
          when={statistics().habit !== undefined && !statistics().practice.linked}
        >
          <Figure
            label={() => t(state.locale.value, "stats_best_streak")}
            value={() => dayCount(statistics().completion.best)}
          />
        </section>
        <AnswerSummary />
        <Changes />
      </div>
    </section>
  );
}
