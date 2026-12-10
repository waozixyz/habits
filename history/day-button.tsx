import { state } from "../state";
import { t } from "../locale";
import { selected } from "../habit/selectors";
import { secondaryPress, toggleDay } from "../habit/actions";
import { dateText } from "ziran/time/time";
import { habitColor, ink } from "../list/presentation";
import { historyDay } from "./days";
import { rememberPosition } from "./state";
import { Icon } from "ziran/icons/icon";
import { dayPress } from "../list/day-press";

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
  return day.running
    ? "var(--mui-primary-container)"
    : day.planned
      ? "var(--dim)"
      : "var(--card)";
}

function foreground(date: number, calendar: boolean): string {
  const day = historyDay(state.openId.value, date);
  return day.complete && day.planned && !(calendar && selected().counter_enabled)
    ? ink(selected())
    : day.planned || day.complete
      ? "var(--fg)"
      : "var(--muted)";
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
      onPointerDown={(event) => {
        rememberPosition();
        dayPress.start(state.openId.value, props.date(), event);
      }}
      onPointerMove={dayPress.move}
      onPointerUp={dayPress.release}
      onPointerCancel={dayPress.cancel}
      onClick={(event) => {
        if (event.detail === 0) {
          rememberPosition();
        }
        dayPress.click(state.openId.value, props.date(), event);
      }}
      onContextMenu={(event) => {
        if (
          selected().counter_enabled &&
          (dayPress.active.value !== "" || event.pointerType === "touch")
        ) {
          return true;
        }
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
            : "var(--card)"
        }
        border={
          historyDay(state.openId.value, props.date()).complete
            ? `1px solid ${accent(props.date())}`
            : "1px solid var(--mui-divider)"
        }
        color={
          historyDay(state.openId.value, props.date()).complete &&
          historyDay(state.openId.value, props.date()).planned
            ? ink(selected())
            : "var(--fg)"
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
