import {
  entry,
  entryStart,
  entryEnd,
  entryError,
  emptyEntry,
  resetTimeFields
} from "./state";
import { spanRole } from "./answers";
import { model, commit, patch, newId, recordOwner } from "../data/client";
import { state } from "../state";
import { selected, day, count, countFloor } from "../habit/selectors";
import {
  now,
  localMinute,
  today,
  clockText,
  clockMinute,
  fromLocalMinute
} from "../../../../modules/time/time";
import { calendarDate, dayOrdinal } from "../../../../modules/time/calendar";
import { copyObject } from "../../../../modules/json/json";
import type { EntryRecord, Answer, DayRecord } from "../data/records";
import { dayComplete } from "../habit/completion";

let draftOwner = -1;
let openedMinute = 0,
  originalMinute = 0,
  openedToday = false;

export function entries(): EntryRecord[] {
  const result: EntryRecord[] = [];
  for (let i = 0; i < model.value.entries.length; i++) {
    const row = model.value.entries[i];
    if (
      row.habit_id === state.openId.value &&
      row.local_date === state.activeDate.value &&
      row.deleted_at === 0
    ) {
      let at = result.length;
      result.push(row);
      while (at > 0 && result[at - 1].started_at < row.started_at) {
        result[at] = result[at - 1];
        at--;
      }
      result[at] = row;
    }
  }
  return result;
}

export function openEntry(id: string) {
  draftOwner = recordOwner.value;
  resetTimeFields();
  let draft = emptyEntry();
  for (let i = 0; i < model.value.entries.length; i++) {
    if (model.value.entries[i].id === id) {
      draft = JSON.parse(JSON.stringify(model.value.entries[i])) as EntryRecord;
    }
  }
  if (!id) {
    draft.id = newId("entry");
    draft.habit_id = state.openId.value;
    draft.local_date = state.activeDate.value;
    draft.started_at = fromLocalMinute(draft.local_date, localMinute(now()) - 1);
    draft.start_minute = draft.local_date === today() ? localMinute(now()) : 0;
  }
  const answers: Answer[] = [],
    questions = selected().questions;
  for (let i = 0; i < draft.answers.length && answers.length < 16; i++) {
    answers.push(draft.answers[i]);
  }
  for (let i = 0; i < questions.length; i++) {
    const question = questions[i];
    let found = false;
    for (let j = 0; j < answers.length; j++) {
      if (answers[j].id === question.id) {
        found = true;
      }
    }
    if (!found && answers.length < 16) {
      answers.push({
        id: question.id,
        answer_type: question.answer_type,
        question: question.text,
        value: ""
      });
    }
  }
  draft.answers = answers;
  entry.value = draft;
  state.entryId.value = id;
  state.dialog.value = "entry";
  entryStart.value = clockText(
    (draft.start_minute || localMinute(draft.started_at)) - 1
  );
  entryEnd.value = draft.ended_at > 0 ? clockText(localMinute(draft.ended_at) - 1) : "";
  entryError.value = false;
  if (selected().span) {
    for (let i = 0; i < answers.length; i++) {
      if (spanRole(i) === 1 && clockMinute(answers[i].value) >= 0) {
        entryStart.value = answers[i].value;
      }
      if (
        spanRole(i) === 2 &&
        draft.ended_at > 0 &&
        clockMinute(answers[i].value) >= 0
      ) {
        entryEnd.value = answers[i].value;
      }
    }
  }
  openedMinute = clockMinute(entryStart.value);
  originalMinute = (draft.start_minute || localMinute(draft.started_at)) - 1;
  openedToday = draft.local_date === today();
}

export function commitEntry(
  value: EntryRecord,
  step: number,
  owner = recordOwner.value
): boolean {
  if (owner !== recordOwner.value) {
    return false;
  }
  const rows = patch(),
    habit = selected(),
    row = copyObject(day(value.habit_id, value.local_date)) as DayRecord;
  value.updated_at = now();
  row.updated_at = value.updated_at;
  if (habit.counter_enabled) {
    row.count = Math.max(
      countFloor(value.habit_id, value.local_date),
      count(value.habit_id, value.local_date) + step
    );
    row.completed = row.count > 0 || habit.counter_target === 0;
  } else {
    let done = value.deleted_at === 0 && (!habit.span || value.ended_at > 0);
    for (let i = 0; i < model.value.entries.length; i++) {
      const other = model.value.entries[i];
      if (
        other.id !== value.id &&
        other.habit_id === value.habit_id &&
        other.local_date === value.local_date &&
        other.deleted_at === 0 &&
        (!habit.span || other.ended_at > 0)
      ) {
        done = true;
      }
    }
    row.count = done ? 1 : 0;
    row.completed = done;
  }
  if (
    !dayComplete(
      row.count,
      row.session_count,
      row.completed ? 1 : 0,
      habit.counter_enabled ? habit.counter_target : -1
    )
  ) {
    row.completion_minute = 0;
  }
  rows.entries.push(value);
  rows.days.push(row);
  return commit(rows, owner);
}

export function startSpan(): boolean {
  const row = emptyEntry();
  row.id = newId("entry");
  row.habit_id = state.openId.value;
  row.local_date = state.activeDate.value;
  row.started_at = now();
  row.start_minute = localMinute(row.started_at);
  return commitEntry(row, 0);
}

function writeEntry(keepAnswers: boolean): boolean {
  if (draftOwner !== recordOwner.value || state.dialog.value !== "entry") {
    return false;
  }
  const row = copyObject(entry.value) as EntryRecord,
    habit = selected();
  const minute = clockMinute(entryStart.value),
    ended = clockMinute(entryEnd.value);
  if (minute < 0 || (habit.span && entryEnd.value !== "" && ended < 0)) {
    entryError.value = true;
    return false;
  }
  if (!state.entryId.value || originalMinute !== minute) {
    row.started_at = fromLocalMinute(row.local_date, minute);
  }
  if (row.started_at !== row.started_at) {
    entryError.value = true;
    return false;
  }
  if (habit.span) {
    if (ended < 0) {
      row.ended_at = 0;
    } else if (!row.ended_at || localMinute(row.ended_at) !== ended + 1) {
      const date =
        ended < minute ? calendarDate(dayOrdinal(row.local_date) + 1) : row.local_date;
      row.ended_at = fromLocalMinute(date, ended);
    }
    if (row.ended_at !== row.ended_at) {
      entryError.value = true;
      return false;
    }
  } else {
    row.ended_at = row.started_at;
  }
  if (
    (!state.entryId.value && openedToday) ||
    (habit.span && minute !== openedMinute)
  ) {
    row.start_minute = minute + 1;
  }
  if (!keepAnswers) {
    row.answers = [];
  } else {
    for (let i = 0; i < row.answers.length; i++) {
      if (row.answers[i].answer_type === 3) {
        const role = spanRole(i);
        row.answers[i].value =
          role === 1
            ? entryStart.value
            : role === 2
              ? row.ended_at > 0
                ? entryEnd.value
                : ""
              : clockText(clockMinute(row.answers[i].value));
      }
    }
  }
  if (
    !commitEntry(row, !state.entryId.value && habit.counter_enabled ? 1 : 0, draftOwner)
  ) {
    entryError.value = true;
    return false;
  }
  state.dialog.value = "";
  return true;
}

export function saveEntry(): boolean {
  return writeEntry(true);
}

export function skipEntry(): boolean {
  return !state.entryId.value && writeEntry(false);
}

export function removeEntry(): boolean {
  if (
    !state.entryId.value ||
    draftOwner !== recordOwner.value ||
    state.dialog.value !== "entry"
  ) {
    return false;
  }
  if (!deleteEntry(state.entryId.value)) {
    entryError.value = true;
    return false;
  }
  state.dialog.value = "";
  return true;
}

export function finishEntry(id: string): boolean {
  for (let i = 0; i < model.value.entries.length; i++) {
    if (model.value.entries[i].id === id) {
      const row = copyObject(model.value.entries[i]) as EntryRecord;
      row.ended_at = Math.max(now(), row.started_at);
      if (!commitEntry(row, 0)) {
        return false;
      }
      if (selected().questions.length) {
        openEntry(id);
      }
      return true;
    }
  }
  return false;
}

export function deleteEntry(id: string): boolean {
  for (let i = 0; i < model.value.entries.length; i++) {
    if (model.value.entries[i].id === id) {
      const row = copyObject(model.value.entries[i]) as EntryRecord;
      row.deleted_at = now();
      return commitEntry(row, selected().counter_enabled ? -1 : 0);
    }
  }
  return false;
}
