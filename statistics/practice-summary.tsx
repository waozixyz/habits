import { BarChart } from "ziran/charts/bars";
import { ValueChart } from "ziran/charts/values";
import { calendarDate, dayOrdinal } from "ziran/time/calendar";
import { dateText, today } from "ziran/time/time";
import { durationText } from "ziran/time/duration";
import { filled } from "ziran/text/format";
import { state } from "../state";
import { t } from "../locale";
import { habitColor } from "../list/presentation";
import { statistics, statisticsWidth } from "./state";
import { FigurePair } from "./figures";
import { holdPoints, bestHold, totalHold, moodAverage } from "./practice-chart";
import { holdDays, selectedHold, selectHold, setHoldDays } from "./practice-state";
import type { PracticeStatistics } from "./practices";
import type { HoldPoint } from "./practice-chart";
import { holdList, HoldEditor } from "./hold-list";

let previous: PracticeStatistics | undefined,
  previousDays = 0,
  previousDate = 0,
  previousLocale = -1,
  cached: HoldPoint[] = [];

function points(): HoldPoint[] {
  const value = statistics().practice,
    days = holdDays.value,
    date = today(),
    locale = state.locale.value;
  if (
    previous !== value ||
    previousDays !== days ||
    previousDate !== date ||
    previousLocale !== locale
  ) {
    cached = holdPoints(value, days, date, (key) => t(locale, key));
    previous = value;
    previousDays = days;
    previousDate = date;
    previousLocale = locale;
  }
  return cached;
}

const color = () => (statistics().habit ? habitColor(statistics().habit!) : "#00864b");

export function PracticeTime() {
  return (
    <section className="statistics-section" when={statistics().practice.linked}>
      <h2>{t(state.locale.value, "stats_practice_time")}</h2>
      <FigurePair
        firstLabel={() => t(state.locale.value, "stats_longest")}
        first={() => durationText(statistics().practice.best)}
        secondLabel={() => t(state.locale.value, "stats_total")}
        second={() => durationText(statistics().practice.total)}
      />
    </section>
  );
}

export function PracticeMood() {
  return (
    <section className="statistics-section" when={statistics().practice.moodTotal > 0}>
      <h2>{t(state.locale.value, "stats_mood_title")}</h2>
      <FigurePair
        firstLabel={() => t(state.locale.value, "stats_mood_average")}
        first={() => moodAverage(statistics().practice.moodAverage)}
        secondLabel={() => t(state.locale.value, "stats_mood_checkins")}
        second={() => String(statistics().practice.moodTotal)}
      />
      <BarChart
        id="statistics-mood"
        label={() => t(state.locale.value, "stats_mood_title")}
        values={() => statistics().practice.moods}
        labels={() => ["1", "2", "3", "4", "5"]}
        colors={() => ["#e2534e", "#ee8b46", "#ebca4d", "#6cc768", "#49c2c0"]}
        maximum={() => statistics().practice.moodTotal}
        width={statisticsWidth}
        color={color}
      />
    </section>
  );
}

export function PracticeHolds() {
  return (
    <section className="statistics-section" when={statistics().practice.hasHolds}>
      <h2>{t(state.locale.value, "stats_wim_hof_hold_rounds")}</h2>
      <div className="entry-controls">
        <button
          id="holds-week"
          className="mui-tonal"
          aria-pressed={holdDays.value === 7}
          onClick={() => setHoldDays(7)}
        >
          1W
        </button>
        <button
          id="holds-month"
          className="mui-tonal"
          aria-pressed={holdDays.value === 31}
          onClick={() => setHoldDays(31)}
        >
          1M
        </button>
      </div>
      <p className="statistics-empty" when={points().length === 0}>
        {t(
          state.locale.value,
          holdDays.value === 31 ? "stats_no_rounds_month" : "stats_no_rounds_week"
        )}
      </p>
      {points().length > 0 ? (
        <FigurePair
          firstLabel={() => t(state.locale.value, "stats_best_hold")}
          first={() => durationText(bestHold(points()))}
          secondLabel={() => t(state.locale.value, "stats_total_hold")}
          second={() => durationText(totalHold(points()))}
        />
      ) : undefined}
      <ValueChart
        id="statistics-holds"
        label={() => t(state.locale.value, "stats_wim_hof_hold_rounds")}
        width={statisticsWidth}
        color={color}
        points={points}
        bands={() => []}
        minimum={() => 0}
        maximum={() => bestHold(points())}
        topLabel={() =>
          filled(t(state.locale.value, "results_metric_seconds"), bestHold(points()))
        }
        bottomLabel={() => filled(t(state.locale.value, "results_metric_seconds"), 0)}
        firstLabel={() =>
          dateText(calendarDate(dayOrdinal(today()) - holdDays.value + 1))
        }
        lastLabel={() => dateText(today())}
        mode="spread"
        averages={true}
        slots={() => holdDays.value}
        selected={() => selectedHold.value}
        onSelect={selectHold}
        height={176}
      />
      {holdList(points())}
      {state.dialog.value === "hold" ? <HoldEditor /> : undefined}
    </section>
  );
}
