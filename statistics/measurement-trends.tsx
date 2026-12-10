import { LineChart } from "ziran/charts/lines";
import { VirtualList } from "ziran/ui/virtual-list";
import { statistics, statisticsWidth } from "./state";
import {
  measurementSelection,
  visibleMeasurements,
  toggleMeasurement
} from "./measurement-state";
import { slotDate } from "./chart-data";
import { state } from "../state";
import { t } from "../locale";
import { HabitBadge } from "../list/habit-row";
import { findHabit } from "../habit/selectors";

function columns(): number {
  return Math.max(1, Math.floor((statisticsWidth() - 26) / 180));
}

function rowItems(row: number): number[] {
  const indices: number[] = [];
  for (
    let i = row * columns();
    i < Math.min((row + 1) * columns(), statistics().trends.length);
    i++
  ) {
    indices.push(i);
  }
  return indices;
}

function LegendRow(props: { row: number }) {
  return (
    <div className="measurement-legend-row">
      {rowItems(props.row).map((index) => (
        <button
          id={`statistics-measurement-${index}`}
          key={`series-${index}`}
          className="measurement-toggle"
          role="checkbox"
          aria-checked={statistics().trends[index].shown}
          aria-label={statistics().trends[index].label}
          width={Math.floor((statisticsWidth() - 26 - (columns() - 1) * 8) / columns())}
          height={52}
          border={`1px solid ${statistics().trends[index].color}`}
          onClick={() => toggleMeasurement(statistics().trends[index].id)}
        >
          <div className="measurement-toggle-content">
            <p color={statistics().trends[index].color}>
              {statistics().trends[index].shown ? "☑" : "☐"}
            </p>
            <HabitBadge
              habit={() => findHabit(statistics().trends[index].habitId)!}
              size={28}
            />
            <p className="measurement-toggle-label">
              {statistics().trends[index].label}
            </p>
          </div>
        </button>
      ))}
    </div>
  );
}

export function MeasurementTrends() {
  return (
    <section
      className="statistics-section"
      when={statistics().habit === undefined && statistics().trends.length > 0}
    >
      <h2>{t(state.locale.value, "stats_metric_trends")}</h2>
      <LineChart
        id="statistics-measurements"
        label={() => t(state.locale.value, "stats_metric_trends")}
        help={() => t(state.locale.value, "stats_trend_keyboard")}
        width={statisticsWidth}
        rows={visibleMeasurements}
        selected={() => measurementSelection.value}
        onSelect={(selection) => {
          measurementSelection.value = selection;
        }}
        firstLabel={() => slotDate(0)}
        lastLabel={() => slotDate(29)}
      >
        <VirtualList
          id="statistics-measurement-legend"
          count={() => Math.ceil(statistics().trends.length / columns())}
          rowHeight={60}
          render={(row) => <LegendRow row={row} />}
        />
      </LineChart>
    </section>
  );
}
