import { BarChart } from "ziran/charts/bars";
import { state } from "../state";
import { t } from "../locale";
import { habitColor } from "../list/presentation";
import { statistics } from "./state";

function color(): string {
  return statistics().habit ? habitColor(statistics().habit!) : "#00864b";
}

export function HourlyActivity(props: { width: () => number }) {
  return (
    <section className="statistics-panel">
      <h2>{t(state.locale.value, "stats_hourly_title")}</h2>
      <p className="statistics-empty" when={statistics().completion.hourTotal === 0}>
        {t(state.locale.value, "stats_hourly_empty")}
      </p>
      <div when={statistics().completion.hourTotal > 0}>
        <BarChart
          id="statistics-hours"
          label={() => t(state.locale.value, "stats_hourly_title")}
          values={() => statistics().completion.hours}
          labels={() =>
            statistics().completion.hours.map(
              (value, index) => (index < 10 ? "0" : "") + String(index) + ":00"
            )
          }
          ticks={() => ["00:00", "06:00", "12:00", "18:00", "24:00"]}
          width={() => props.width() - 28}
          color={color}
        />
      </div>
    </section>
  );
}

export function WeekdayPattern(props: { width: () => number }) {
  return (
    <section className="statistics-panel" when={statistics().habit !== undefined}>
      <h2>{t(state.locale.value, "stats_weekday_pattern")}</h2>
      <BarChart
        id="statistics-weekdays"
        label={() => t(state.locale.value, "stats_weekday_pattern")}
        values={() =>
          [6, 0, 1, 2, 3, 4, 5].map((index) => statistics().completion.weekdays[index])
        }
        labels={() =>
          [
            "day_sun",
            "day_mon",
            "day_tue",
            "day_wed",
            "day_thu",
            "day_fri",
            "day_sat"
          ].map((key) => t(state.locale.value, key))
        }
        width={() => props.width() - 28}
        color={color}
        height={84}
      />
    </section>
  );
}
