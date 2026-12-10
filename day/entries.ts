import {
  entry,
  entryStart,
  entryEnd,
  entryError,
  emptyEntry,
  resetTimeFields
} from "./state";
import { spanRole } from "./answers";
import {
  model,
  commit,
  patch,
  newId,
  recordOwner,
  readStatus,
  writeStatus
} from "../data/client";
import { state } from "../state";
import { findHabit, day, count, countFloor } from "../habit/selectors";
import {
  now,
  localMinute,
  today,
  clockText,
  clockMinute,
  fromLocalMinute
} from "ziran/time/time";
import { calendarDate, dayOrdinal } from "ziran/time/calendar";
import { copyObject } from "ziran/json/json";
import type { EntryRecord, Answer, DayRecord } from "../data/records";
import { dayComplete } from "../habit/completion";
import { clockAnswerMinute } from "../habit/questions";

let draftOwner = -1,
  draftVersion = 0,
  submittedDraft = -1;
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

function currentEntry(id: string): EntryRecord | undefined {
  for (let i = 0; i < model.value.entries.length; i++) {
    const row = model.value.entries[i];
    if (
      row.id === id &&
      row.deleted_at === 0 &&
      row.habit_id === state.openId.value &&
      row.local_date === state.activeDate.value
    ) {
      return row;
    }
  }
  return undefined;
}

export function openEntry(id: string) {
  const habit = findHabit(state.openId.value),
    stored = id ? currentEntry(id) : undefined;
  if (readStatus.value !== "ok" || !habit || (id && stored === undefined)) {
    return;
  }
  draftOwner = recordOwner.value;
  draftVersion++;
  resetTimeFields();
  const draft = stored ? (copyObject(stored) as EntryRecord) : emptyEntry();
  if (!id) {
    draft.id = newId("entry");
    draft.habit_id = state.openId.value;
    draft.local_date = state.activeDate.value;
    draft.started_at = fromLocalMinute(draft.local_date, localMinute(now()) - 1);
    draft.start_minute = draft.local_date === today() ? localMinute(now()) : 0;
  }
  const answers: Answer[] = [],
    questions = habit.questions;
  for (let i = 0; i < draft.answers.length && answers.length < 16; i++) {
    answers.push(copyObject(draft.answers[i]) as Answer);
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
  if (habit.span) {
    for (let i = 0; i < answers.length; i++) {
      const minute = clockAnswerMinute(answers[i].value);
      if (spanRole(i) === 1 && minute >= 0) {
        entryStart.value = clockText(minute);
      }
      if (spanRole(i) === 2 && draft.ended_at > 0 && minute >= 0) {
        entryEnd.value = clockText(minute);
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
  owner = recordOwner.value,
  onDurable?: () => void
): boolean {
  const habit = findHabit(value.habit_id);
  if (owner !== recordOwner.value || readStatus.value !== "ok" || !habit) {
    return false;
  }
  const rows = patch(),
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
  return commit(rows, owner, onDurable);
}

export function entryFailed(): boolean {
  return (
    entryError.value ||
    (draftOwner === recordOwner.value &&
      submittedDraft === draftVersion &&
      writeStatus.value !== "ok" &&
      writeStatus.value !== "pending")
  );
}

function writePending(): boolean {
  return writeStatus.value === "pending";
}

function savedEntry(value?: EntryRecord): () => void {
  const owner = draftOwner,
    version = draftVersion,
    screen = state.screen.value,
    habit = state.openId.value,
    date = state.activeDate.value,
    id = state.entryId.value,
    draft = JSON.stringify(entry.value),
    start = entryStart.value,
    end = entryEnd.value;
  return () => {
    if (
      owner === recordOwner.value &&
      version === draftVersion &&
      state.screen.value === screen &&
      state.openId.value === habit &&
      state.activeDate.value === date &&
      state.dialog.value === "entry" &&
      state.entryId.value === id
    ) {
      if (
        JSON.stringify(entry.value) === draft &&
        entryStart.value === start &&
        entryEnd.value === end
      ) {
        entryError.value = false;
        state.dialog.value = "";
      } else if (value !== undefined) {
        // Keep edits made during the write, but advance their durable base.
        // Saving this draft again edits the same entry without counting twice.
        state.entryId.value = value.id;
        entry.value.started_at = value.started_at;
        entry.value.ended_at = value.ended_at;
        entry.value.start_minute = value.start_minute;
        entry.value.updated_at = value.updated_at;
        originalMinute = (value.start_minute || localMinute(value.started_at)) - 1;
        openedMinute = clockMinute(start);
      }
    }
  };
}

export function startSpan(): boolean {
  const habit = findHabit(state.openId.value);
  if (!habit || !habit.span) {
    return false;
  }
  const row = emptyEntry();
  row.id = newId("entry");
  row.habit_id = state.openId.value;
  row.local_date = state.activeDate.value;
  row.started_at = now();
  row.start_minute = localMinute(row.started_at);
  return commitEntry(row, 0);
}

function writeEntry(keepAnswers: boolean): boolean {
  if (
    draftOwner !== recordOwner.value ||
    state.dialog.value !== "entry" ||
    writePending()
  ) {
    return false;
  }
  const habit = findHabit(entry.value.habit_id);
  if (
    !habit ||
    entry.value.habit_id !== state.openId.value ||
    entry.value.local_date !== state.activeDate.value ||
    (state.entryId.value !== "" && currentEntry(state.entryId.value) === undefined)
  ) {
    entryError.value = true;
    return false;
  }
  const row = copyObject(entry.value) as EntryRecord;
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
    row.answers = [];
    for (let i = 0; i < entry.value.answers.length; i++) {
      const answer = copyObject(entry.value.answers[i]) as Answer;
      if (answer.answer_type === 3) {
        const role = spanRole(i);
        answer.value =
          role === 1
            ? entryStart.value
            : role === 2
              ? row.ended_at > 0
                ? entryEnd.value
                : ""
              : clockText(clockAnswerMinute(answer.value));
      }
      row.answers.push(answer);
    }
  }
  submittedDraft = draftVersion;
  entryError.value = false;
  const result = commitEntry(
    row,
    !state.entryId.value && habit.counter_enabled ? 1 : 0,
    draftOwner,
    savedEntry(row)
  );
  if (!result && !writePending()) {
    entryError.value = true;
  }
  return result;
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
    state.dialog.value !== "entry" ||
    writePending()
  ) {
    return false;
  }
  submittedDraft = draftVersion;
  entryError.value = false;
  const result = deleteEntry(state.entryId.value, savedEntry());
  if (!result && !writePending()) {
    entryError.value = true;
  }
  return result;
}

export function finishEntry(id: string): boolean {
  const stored = currentEntry(id),
    habit = stored ? findHabit(stored.habit_id) : undefined;
  if (!stored || stored.ended_at !== 0 || !habit || !habit.span) {
    return false;
  }
  const row = copyObject(stored) as EntryRecord,
    version = draftVersion,
    screen = state.screen.value,
    dialog = state.dialog.value;
  row.ended_at = Math.max(now(), row.started_at);
  return commitEntry(row, 0, recordOwner.value, () => {
    const currentHabit = findHabit(row.habit_id);
    if (
      version === draftVersion &&
      state.screen.value === screen &&
      state.openId.value === row.habit_id &&
      state.activeDate.value === row.local_date &&
      state.dialog.value === dialog &&
      currentHabit !== undefined &&
      currentHabit.questions.length > 0
    ) {
      openEntry(id);
    }
  });
}

export function deleteEntry(id: string, onDurable?: () => void): boolean {
  const stored = currentEntry(id),
    habit = stored ? findHabit(stored.habit_id) : undefined;
  if (!stored || !habit) {
    return false;
  }
  const row = copyObject(stored) as EntryRecord;
  row.deleted_at = now();
  return commitEntry(row, habit.counter_enabled ? -1 : 0, recordOwner.value, onDurable);
}
