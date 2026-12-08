import { signal } from "ziran";
import { ValueChart } from "../../../../modules/charts/values";
import { statistics, statisticsWidth } from "./state";
import { habitColor } from "../list/presentation";
import { state } from "../state";
import { t } from "../locale";
import { answerPlot, dailyPoints, slotDate } from "./chart-data";
import { valueText } from "./values";
import type { AnswerStatistics } from "./answers";

const selection = signal({ id: "", index: -1 });

function color(): string {
  return statistics().habit ? habitColor(statistics().habit!) : "#00864b";
}

function highest(): number {
  let value = 1;
  const values = statistics().completion.daily;
  for (let i = 0; i < values.length; i++) {
    if (values[i] > value) {
      value = values[i];
    }
  }
  return value;
}

function chosen(id: string, initial: number): number {
  return selection.value.id === id ? selection.value.index : initial;
}

function select(id: string, index: number) {
  selection.value = { id, index };
}

export function CompletionTrend() {
  return (
    <section className="statistics-section">
      <h2>{t(state.locale.value, "stats_daily_completions")}</h2>
      <ValueChart
        id="statistics-daily"
        label={() => t(state.locale.value, "stats_daily_completions")}
        width={statisticsWidth}
        color={color}
        points={() => dailyPoints(statistics().completion.daily)}
        bands={() => []}
        minimum={() => 0}
        maximum={() => highest()}
        topLabel={() => String(highest())}
        bottomLabel={() => "0"}
        firstLabel={() => slotDate(0)}
        lastLabel={() => slotDate(29)}
        mode="line"
        slots={30}
        height={130}
        selected={() => chosen("daily-" + state.openId.value, 29)}
        onSelect={(index) => select("daily-" + state.openId.value, index)}
      />
    </section>
  );
}

export function AnswerChart(props: { chart: () => AnswerStatistics }) {
  const id = () => "answer-" + state.openId.value + "-" + String(props.chart().id);
  return (
    <ValueChart
      id={`statistics-answer-${props.chart().id}`}
      label={() => props.chart().title || t(state.locale.value, "stats_spans_title")}
      width={statisticsWidth}
      color={color}
      points={() => answerPlot(props.chart()).points}
      bands={() => answerPlot(props.chart()).bands}
      minimum={() => answerPlot(props.chart()).minimum}
      maximum={() => answerPlot(props.chart()).maximum}
      topLabel={() =>
        valueText(props.chart().type, Math.trunc(answerPlot(props.chart()).maximum))
      }
      bottomLabel={() =>
        valueText(props.chart().type, Math.trunc(answerPlot(props.chart()).minimum))
      }
      firstLabel={() => ""}
      lastLabel={() => ""}
      mode={props.chart().type === 3 ? "dots" : "bars"}
      slots={30}
      selected={() => chosen(id(), -1)}
      onSelect={(index) => select(id(), index)}
    />
  );
}
