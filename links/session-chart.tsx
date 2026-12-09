import { viewport } from "ziran/ui";
import { ValueChart } from "../../../../modules/charts/values";
import type { ChartPoint } from "../../../../modules/charts/geometry";
import type { LinkDay } from "../data/records";
import { state } from "../state";
import { t } from "../locale";
import { filled } from "../../../../modules/text/format";
import { beginRound } from "./actions";
import { roundEditing, roundEdit, roundActive } from "./round-state";
import { sessionId } from "./sessions";

export function roundIndexes(value: LinkDay): number[] {
  const rows: number[] = [];
  for (let i = 0; i < value.rounds.length && i < 32; i++) {
    rows.push(i);
  }
  return rows;
}

function points(value: LinkDay): ChartPoint[] {
  const rows: ChartPoint[] = [];
  for (let i = 0; i < value.rounds.length && i < 32; i++) {
    rows.push({
      slot: i,
      value: value.rounds[i],
      good: 1,
      label:
        filled(t(state.locale.value, "round_number_label"), i + 1) +
        " · " +
        filled(t(state.locale.value, "results_metric_seconds"), value.rounds[i])
    });
  }
  return rows;
}

function highest(value: LinkDay): number {
  let result = 1;
  for (let i = 0; i < value.rounds.length && i < 32; i++) {
    result = Math.max(result, value.rounds[i]);
  }
  return result;
}

export function SessionChart(props: { session: () => LinkDay }) {
  return (
    <ValueChart
      id={`session-chart-${sessionId(props.session())}`}
      label={() =>
        filled(t(state.locale.value, "results_rounds"), props.session().rounds.length)
      }
      width={() => Math.max(0, Math.min(680, viewport().width - 32) - 34)}
      color={() => "#0b0b0b"}
      points={() => points(props.session())}
      bands={() => []}
      minimum={() => 0}
      maximum={() => highest(props.session())}
      topLabel={() =>
        filled(
          t(state.locale.value, "results_metric_seconds"),
          highest(props.session())
        )
      }
      bottomLabel={() => filled(t(state.locale.value, "results_metric_seconds"), 0)}
      firstLabel={() => filled(t(state.locale.value, "round_number_label"), 1)}
      lastLabel={() =>
        props.session().rounds.length > 1
          ? filled(
              t(state.locale.value, "round_number_label"),
              Math.min(32, props.session().rounds.length)
            )
          : ""
      }
      mode="line"
      slots={Math.max(1, Math.min(32, props.session().rounds.length))}
      height={100}
      selected={() =>
        roundActive() && roundEditing(sessionId(props.session()), roundEdit.value.round)
          ? roundEdit.value.round
          : -1
      }
      onSelect={(index) => beginRound(sessionId(props.session()), index)}
    />
  );
}
