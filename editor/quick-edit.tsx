import { clockText } from "ziran/time/time";
import { state } from "../state";
import { t } from "../locale";
import { format } from "../statistics/presentation";
import type { EditSection } from "./state";
import { editor, schedule } from "./state";
import { difficultyLabel } from "./tracking";
import { TargetControl } from "./tracking-controls";

function label(key: string) {
  return t(state.locale.value, key);
}

function scheduleSummary(): string {
  const rule = schedule();
  if (rule.repeat === 6) return label("repeat_none");
  const single = ["", "every_day", "every_week", "every_month", "every_year"];
  const multiple = [
    "",
    "every_n_days",
    "every_n_weeks",
    "every_n_months",
    "every_n_years"
  ];
  let summary =
    rule.repeat === 5
      ? label("repeat_formula")
      : rule.every > 1
        ? format(label(multiple[rule.repeat]), [String(rule.every)])
        : label(single[rule.repeat]);
  if (rule.repeat === 2 && rule.every === 1) {
    const names = [
      "day_mon",
      "day_tue",
      "day_wed",
      "day_thu",
      "day_fri",
      "day_sat",
      "day_sun"
    ];
    const days = names.filter((_, i) => (rule.weekdays & (1 << i)) !== 0);
    summary = days.length === 7 ? label("every_day") : days.map(label).join(", ");
  }
  const time = editor.reminder.value;
  return (
    summary +
    " · " +
    (time === "" ? label("reminder_off") : clockText(Number(time) * 60))
  );
}

function Card(props: { section: EditSection; summary: string }) {
  return (
    <button
      className="edit-card"
      id={`open-${props.section}`}
      onClick={() => {
        editor.section.value = props.section;
      }}
    >
      <div className="edit-card-text">
        <p>{label(props.section)}</p>
        <p className="edit-summary">{props.summary}</p>
      </div>
      <p className="edit-chevron">›</p>
    </button>
  );
}

export function QuickEdit() {
  const habit = editor.draft.value;
  const tracking = habit.counter_enabled
    ? format(label("tracking_count"), [editor.target.value])
    : label(habit.span ? "tracking_span" : "tracking_check");
  return (
    <div className="edit-links">
      <TargetControl />
      <Card section="routine_title" summary={scheduleSummary()} />
      <Card
        section="tracking_title"
        summary={`${tracking} · ${label(difficultyLabel(habit.difficulty))}`}
      />
      <Card section="questions_label" summary={label("linked_practices_title")} />
      <Card section="habit_archive_button" summary={label("delete_habit_button")} />
    </div>
  );
}
