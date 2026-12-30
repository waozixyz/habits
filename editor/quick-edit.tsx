import { bounds } from "ziran";
import { scrollBy } from "ziran/scroll/index";
import { Accordion } from "ziran/mui/accordion";
import { Switch } from "ziran/mui/switch";
import { ArchiveIcon } from "../components/archive-icon";
import { ScheduleEditor } from "./schedule";
import { Questions } from "./questions";
import { LinkedPractices } from "./linked-practices";
import { DeleteHabit } from "./actions";
import { clockText } from "ziran/time/time";
import { state } from "../state";
import { t } from "../locale";
import { format } from "../statistics/presentation";
import type { EditSection } from "./state";
import { editor, schedule } from "./state";
import { difficultyLabel } from "./tracking";
import { TargetControl, TrackingControls } from "./tracking-controls";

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

// Measure after the old panel has closed and the new one has its final height.
function revealPanel() {
  editor.revealSection.value = false;
  const body = bounds("editor-body");
  const section = editor.section.value;
  const card = bounds(section ? `edit-${section}` : "edit-name");
  if (!body || !card) return true;
  const top = card.y - body.y - 8;
  const bottom = card.y + card.height + 8 - body.y - body.height;
  if (top < 0 || bottom > 0)
    scrollBy(Math.round(Math.min(top, Math.max(0, bottom))), "editor-body");
  return true;
}

function Panel(props: { section: EditSection }) {
  if (props.section === "routine_title") return <ScheduleEditor />;
  if (props.section === "tracking_title") return <TrackingControls />;
  if (props.section === "questions_label")
    return (
      <div>
        <Questions />
        <LinkedPractices />
      </div>
    );
  return (
    <div>
      <div className="editor-control editor-archive">
        <label htmlFor="edit-archive">{label("habit_archive_button")}</label>
        <Switch
          id="edit-archive"
          label={() => label("habit_archive_button")}
          checked={() => editor.draft.value.deactivated}
          onChange={(checked) => {
            editor.draft.value.deactivated = checked;
          }}
        />
      </div>
      <DeleteHabit />
    </div>
  );
}

function Card(props: { section: EditSection; summary: string }) {
  const section = props.section;
  const open = editor.section.value === section;
  return (
    <div className={open ? "edit-card expanded" : "edit-card"}>
      <Accordion
        id={`edit-${section}`}
        label={() => label(section)}
        expanded={() => editor.section.value === section}
        onChange={(expanded) => {
          editor.section.value = expanded ? section : "";
          editor.revealSection.value = expanded;
        }}
      >
        {open ? <Panel section={section} /> : undefined}
      </Accordion>
      <div className={`edit-symbol ${section}`}>
        {section === "habit_archive_button" ? (
          <ArchiveIcon />
        ) : (
          <svg width={20} height={20} viewBox="0 0 24 24" aria-hidden={true}>
            <path
              d={section === "routine_title"
                ? "M4 5h16v16H4zM4 10h16M8 3v4M16 3v4M8 15l3 3 5-5"
                : section === "tracking_title"
                  ? "M2 12h5l3-9 4 18 3-9h5"
                  : "M21 12a9 9 0 1 1-18 0 9 9 0 1 1 18 0M9 9a3 3 0 1 1 4 3q-1 .5-1 2M12 17h.01"}
              fill="none"
              stroke="currentColor"
              stroke-width={2}
              stroke-linecap="round"
              stroke-linejoin="round"
            />
          </svg>
        )}
      </div>
      <p className="edit-summary">{props.summary}</p>
    </div>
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
      <div className="edit-reveal" when={editor.revealSection.value} onFrame={revealPanel} />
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
