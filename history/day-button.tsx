import { state } from "../state";
import { t } from "../locale";
import { selected } from "../habit/selectors";
import { secondaryPress, toggleDay } from "../habit/actions";
import { dateText } from "../../../../modules/time/time";
import { habitColor, ink } from "../list/presentation";
import { historyDay } from "./days";
import { rememberPosition } from "./state";
import { Icon } from "../../../../modules/icons/icon";

function accent(date: number): string {
  const habit = selected();
  return historyDay(state.openId.value, date).planned
    ? habitColor(habit)
    : habitColor({
        color_r: (habit.color_r + 255) / 2,
        color_g: (habit.color_g + 255) / 2,
        color_b: (habit.color_b + 255) / 2
      });
}

function color(date: number, calendar: boolean): string {
  const day = historyDay(state.openId.value, date);
  if (day.complete && !(calendar && selected().counter_enabled)) {
    return accent(date);
  }
  return day.running ? "#e6f4eb" : day.planned ? "#f1f1f1" : "#ffffff";
}

function foreground(date: number, calendar: boolean): string {
  const day = historyDay(state.openId.value, date);
  return day.complete && day.planned && !(calendar && selected().counter_enabled)
    ? ink(selected())
    : day.planned || day.complete
      ? "#0b0b0b"
      : "#606060";
}

export function HistoryDay(props: { date: () => number; calendar: boolean }) {
  return (
    <button
      id={`history-day-${props.date()}`}
      className={props.calendar ? "history-day calendar-day" : "history-day weekly-day"}
      disabled={!historyDay(state.openId.value, props.date()).enabled}
      aria-label={`${dateText(props.date())}${historyDay(state.openId.value, props.date()).running ? ", " + t(state.locale.value, "span_running") : ""}`}
      aria-pressed={historyDay(state.openId.value, props.date()).complete}
      bg={color(props.date(), props.calendar)}
      color={foreground(props.date(), props.calendar)}
      onClick={() => {
        rememberPosition();
        toggleDay(state.openId.value, props.date());
      }}
      onContextMenu={(event) => {
        if (!secondaryPress(event)) {
          return false;
        }
        rememberPosition();
        toggleDay(state.openId.value, props.date(), true);
        return true;
      }}
    >
      <p>{props.calendar ? props.date() % 100 : dateText(props.date())}</p>
      <p className="history-count" when={selected().counter_enabled && !props.calendar}>
        {historyDay(state.openId.value, props.date()).count} /{" "}
        {selected().counter_target}
      </p>
      <div
        className="calendar-count"
        when={
          props.calendar &&
          selected().counter_enabled &&
          (historyDay(state.openId.value, props.date()).count > 0 ||
            historyDay(state.openId.value, props.date()).complete)
        }
        bg={
          historyDay(state.openId.value, props.date()).complete
            ? accent(props.date())
            : "#ffffff"
        }
        border={
          historyDay(state.openId.value, props.date()).complete
            ? `1px solid ${accent(props.date())}`
            : "1px solid #c0c0c0"
        }
        color={
          historyDay(state.openId.value, props.date()).complete &&
          historyDay(state.openId.value, props.date()).planned
            ? ink(selected())
            : "#0b0b0b"
        }
      >
        <p when={historyDay(state.openId.value, props.date()).count > 0}>
          {historyDay(state.openId.value, props.date()).count}
        </p>
        <Icon
          id={() => (historyDay(state.openId.value, props.date()).count === 0 ? 6 : 0)}
          size={16}
          color={() => ink(selected())}
          label={() => ""}
        />
      </div>
      <p
        className="history-running"
        when={historyDay(state.openId.value, props.date()).running}
      >
        ◷
      </p>
    </button>
  );
}
