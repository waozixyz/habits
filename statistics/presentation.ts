import { state } from "../state";
import { t } from "../locale";
import { spanText, valueText, averageText } from "./values";
import type { AnswerStatistics } from "./answers";

export function format(template: string, values: string[]): string {
  let text = "",
    value = 0;
  for (let i = 0; i < template.length; i++) {
    if (
      template.charAt(i) === "%" &&
      (template.charAt(i + 1) === "s" || template.charAt(i + 1) === "d") &&
      value < values.length
    ) {
      text += values[value++];
      i++;
    } else {
      text += template.charAt(i);
    }
  }
  return text;
}

export function dayCount(days: number): string {
  return format(
    t(state.locale.value, days === 1 ? "stats_day_singular" : "stats_day_plural"),
    [String(days)]
  );
}

export function answerCoverage(chart: AnswerStatistics): string {
  return String(chart.days) + "/30";
}

export function answerFigures(chart: AnswerStatistics): {
  firstLabel: string;
  first: string;
  secondLabel: string;
  second: string;
} {
  let firstLabel = "stats_average",
    first = "-",
    secondLabel = chart.type === 5 ? "stats_longest" : "stats_total",
    second = "-";
  if (chart.type === 4) {
    firstLabel = "answer_yes";
    secondLabel = "stats_answered";
    second = answerCoverage(chart);
    if (chart.answered > 0) {
      first =
        String(
          Math.floor(
            (chart.yes * 100 + Math.floor(chart.answered / 2)) / chart.answered
          )
        ) + "%";
    }
  } else if (chart.points.length) {
    first = averageText(chart.type, chart.average);
    if (chart.type === 3) {
      secondLabel = "stats_time_range";
      second = valueText(3, chart.lowest) + " - " + valueText(3, chart.highest);
    } else {
      second = chart.type === 5 ? spanText(chart.highest) : String(chart.sum);
    }
  }
  if (chart.judged > 0) {
    secondLabel = "stats_on_target";
    second = String(chart.good) + "/" + String(chart.judged);
  }
  return { firstLabel, first, secondLabel, second };
}
