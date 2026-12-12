import type { Goal, HabitRecord, Question } from "../data/records";

const editedFields = [
  "name",
  "description",
  "color_r",
  "color_g",
  "color_b",
  "icon",
  "reminder_hour",
  "difficulty",
  "custom_coins",
  "coin_halves",
  "sync_mode",
  "sync_activity",
  "counter_enabled",
  "counter_target",
  "span"
];

function applyGoal(draft: Goal, current: Goal): Goal {
  const value = JSON.parse(JSON.stringify(current)) as Goal;
  value.kind = draft.kind;
  value.low = draft.low;
  value.high = draft.high;
  return value;
}

function applyQuestion(draft: Question, current: Question | undefined): Question {
  if (!current) {
    return draft;
  }
  const value = JSON.parse(JSON.stringify(current)) as Question;
  value.answer_type = draft.answer_type;
  value.text = draft.text;
  value.goal = applyGoal(draft.goal, current.goal);
  return value;
}

// Preserve order, coin start date, schedule history and newer peer fields.
// Archive status changes only when explicitly edited from the opening draft.
export function applyHabitDraft(
  draft: HabitRecord,
  current: HabitRecord | undefined,
  original?: HabitRecord
): HabitRecord {
  const edited = JSON.parse(JSON.stringify(draft)) as HabitRecord;
  if (!current) {
    return edited;
  }
  const value = JSON.parse(JSON.stringify(current)) as HabitRecord;
  for (let i = 0; i < editedFields.length; i++) {
    const field = editedFields[i];
    value[field] = edited[field];
  }
  if (original && edited.deactivated !== original.deactivated) {
    value.deactivated = edited.deactivated;
  }
  if (edited.linked_targets !== undefined || current.linked_targets !== undefined) {
    value.linked_targets = edited.linked_targets || [];
  }
  if (edited.linked_apps !== undefined) {
    value.linked_apps = edited.linked_apps;
  }
  value.span_goal = applyGoal(edited.span_goal, current.span_goal);
  value.questions = [];
  for (let i = 0; i < edited.questions.length; i++) {
    const question = edited.questions[i];
    let previous: Question | undefined;
    for (let j = 0; j < current.questions.length; j++) {
      if (current.questions[j].id === question.id) {
        previous = current.questions[j];
        break;
      }
    }
    value.questions.push(applyQuestion(question, previous));
  }
  return value;
}
