import { TimePicker } from "../../../../modules/ui/time-picker";
import {
  clockMinute,
  clockText,
  localMinute,
  now
} from "../../../../modules/time/time";
import { timeFieldState } from "./state";
import { state } from "../state";
import { t } from "../locale";

interface TimeFieldProps {
  id: string;
  label: () => string;
  value: () => string;
  onChange: (value: string) => void;
  clearable?: boolean;
  running?: boolean;
}

export function TimeField(props: TimeFieldProps) {
  return (
    <TimePicker
      state={() => timeFieldState(props.id)}
      id={props.id}
      label={props.label}
      value={() => clockMinute(props.value())}
      onChange={(value) => props.onChange(clockText(value))}
      now={() => localMinute(now()) - 1}
      hourLabel={() => props.label() + " · " + t(state.locale.value, "unit_hours")}
      minuteLabel={() => props.label() + " · " + t(state.locale.value, "unit_minutes")}
      nowLabel={() => t(state.locale.value, "statistics_now_label")}
      doneLabel={() => t(state.locale.value, "done_button")}
      clearLabel={
        props.clearable ? () => t(state.locale.value, "clear_button") : undefined
      }
      placeholder={() =>
        props.running ? t(state.locale.value, "span_running") : "--:--"
      }
    />
  );
}
