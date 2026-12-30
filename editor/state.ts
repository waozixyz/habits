import { defaultGoal, goalKinds, spanRole } from "../habit/questions";
import { signal } from "ziran";
import { state } from "../state";
import { enqueueNotification } from "../notifications";
import { newHabit } from "../data/defaults";
import {
  model,
  commit,
  patch,
  newId,
  recordOwner,
  readStatus,
  writeStatus
} from "../data/client";
import { habits, findHabit } from "../habit/selectors";
import { now, today } from "ziran/time/time";
import { dayOrdinal, lastDayOfMonth, weekday } from "ziran/time/calendar";
import type { HabitRecord, Question, Schedule, Goal } from "../data/records";
import {
  currentSchedule,
  formulaMaxBytes,
  fromWeekdays,
  normalize,
  setSchedule as updateSchedule,
  validScheduleDate
} from "../habit/schedules";
import { changesBetween } from "../habit/changes";
import { trim, equalIgnoringCase, integer } from "ziran/text/ascii";
import { byteLength } from "ziran/text/utf8";
import { goalFields, goalNumber, validGoal } from "./goals";
import type { GoalFields } from "./goals";
import { overview } from "../navigation/overview";
import { rememberPosition } from "../history/state";
import { hasLinkedTargets } from "../links/targets";
import { applyHabitDraft } from "./record";
import { startDateText, startDateValue } from "./start-date";
import {
  allocateQuestionId,
  reserveQuestions,
  storedQuestionIds
} from "./question-ids";

let draftOwner = -1,
  draftGeneration = 0;
let draftReturn = "overview";

interface GoalDrafts {
  [id: string]: GoalFields;
}

export type EditSection = "" | "routine_title" | "tracking_title" | "questions_label" | "habit_archive_button";

export const editor = {
  draft: signal(newHabit("", "", 0)),
  before: signal(""),
  quick: signal(false),
  section: signal<EditSection>(""),
  revealSection: signal(false),
  target: signal("1"),
  coins: signal("1"),
  reminder: signal(""),
  start: signal(""),
  rule: signal(fromWeekdays(0)),
  baseline: signal(""),
  moreColors: signal(false),
  moreIcons: signal(false),
  goalFields: signal<GoalDrafts>({ span: goalFields("span", 5, defaultGoal(5)) })
};

function draftText(): string {
  return JSON.stringify({
    habit: editor.draft.value,
    rule: editor.rule.value,
    target: editor.target.value,
    coins: editor.coins.value,
    reminder: editor.reminder.value,
    start: editor.start.value,
    goals: editor.goalFields.value
  });
}

export function hasUnsaved(): boolean {
  return (
    draftOwner === recordOwner.value &&
    state.screen.value === "editor" &&
    draftText() !== editor.baseline.value
  );
}

export function canAddHabit(): boolean {
  return (
    readStatus.value === "ok" && writeStatus.value !== "pending" && habits().length < 32
  );
}

export function editHabit(id: string, quick = false) {
  const existing = findHabit(id);
  if (
    readStatus.value !== "ok" ||
    (id !== "" && !existing) ||
    (id === "" && !canAddHabit())
  ) {
    return;
  }
  draftOwner = recordOwner.value;
  draftReturn = state.screen.value === "habit" ? "habit" : "overview";
  if (draftReturn === "habit") {
    rememberPosition();
  }
  draftGeneration++;
  const draft = existing
    ? (JSON.parse(JSON.stringify(existing)) as HabitRecord)
    : newHabit(newId("habit"), "", habits().length);
  editor.draft.value = draft;
  editor.before.value = existing ? JSON.stringify(existing) : "";
  editor.section.value = "";
  editor.revealSection.value = false;
  editor.quick.value = !existing && quick;
  state.openId.value = draft.id;
  editor.target.value = String(draft.counter_target);
  editor.coins.value = String(draft.coin_halves / 2);
  editor.reminder.value = draft.reminder_hour < 0 ? "" : String(draft.reminder_hour);
  editor.rule.value = JSON.parse(JSON.stringify(currentSchedule(draft))) as Schedule;
  editor.start.value = startDateText(editor.rule.value.start);
  editor.goalFields.value = { span: goalFields("span", 5, draft.span_goal) };
  for (let i = 0; i < draft.questions.length; i++) {
    const question = draft.questions[i];
    const id = "question-" + String(question.id);
    editor.goalFields.value[id] = goalFields(id, question.answer_type, question.goal);
  }
  editor.baseline.value = draftText();
  editor.moreColors.value = false;
  editor.moreIcons.value = false;
  state.dialog.value = "";
  state.screen.value = "editor";
}

export function setField(field: string, value: string | number | boolean) {
  editor.draft.value[field] = value;
}

function editText(previous: string, next: string, limit: number): string {
  const size = byteLength(next);
  // Existing records can exceed the limit. Let their owners shorten them gradually.
  return size <= limit || size < byteLength(previous) ? next : previous;
}

export function setHabitText(field: "name" | "description", value: string) {
  const draft = editor.draft.value;
  const previous = draft[field];
  const next = editText(previous, value, field === "name" ? 39 : 255);
  draft[field] = next;
  // The native field already paints accepted text. Rebuild for a rejected edit
  // so the restored value stays correct.
  if (next === value) {
    return { nativeTextOnly: true };
  }
}

export function setQuestionText(question: Question, value: string) {
  question.text = editText(question.text, value, 95);
}

function questionScope(habitId: string): string {
  return String(recordOwner.value) + ":" + habitId;
}

function originalQuestions(): Question[] {
  return editor.before.value
    ? (JSON.parse(editor.before.value) as HabitRecord).questions
    : [];
}

export function addQuestion() {
  const draft = editor.draft.value;
  if (draft.questions.length >= 8) {
    return;
  }
  const reserved = storedQuestionIds(model.value, draft.id);
  reserveQuestions(reserved, originalQuestions());
  reserveQuestions(reserved, draft.questions);
  const id = allocateQuestionId(reserved, now(), questionScope(draft.id));
  if (id === undefined) {
    enqueueNotification("results_write_failed");
    return;
  }
  const question = { id, answer_type: 1, text: "", goal: defaultGoal(1) };
  draft.questions.push(question);
  const fieldId = "question-" + String(id);
  editor.goalFields.value[fieldId] = goalFields(fieldId, 1, question.goal);
}

export function removeQuestion(index: number) {
  const rows: Question[] = [];
  for (let i = 0; i < editor.draft.value.questions.length; i++) {
    if (i !== index) {
      rows.push(editor.draft.value.questions[i]);
    }
  }
  editor.draft.value.questions = rows;
  const keep: GoalDrafts = { span: fieldsFor("span") };
  for (let i = 0; i < rows.length; i++) {
    const id = "question-" + String(rows[i].id);
    keep[id] = fieldsFor(id);
  }
  editor.goalFields.value = keep;
}

export function fieldsFor(id: string): GoalFields {
  return editor.goalFields.value[id];
}

export function resetGoalFields(id: string, answerType: number, goal: Goal) {
  const fields = fieldsFor(id),
    next = goalFields(id, answerType, goal);
  fields.low = next.low;
  fields.high = next.high;
}

export function setAnswerType(question: Question, answerType: number) {
  if (answerType < 1 || answerType > 4 || answerType === question.answer_type) {
    return;
  }
  question.answer_type = answerType;
  const goal = defaultGoal(question.answer_type);
  question.goal.kind = goal.kind;
  question.goal.low = goal.low;
  question.goal.high = goal.high;
  resetGoalFields(
    "question-" + String(question.id),
    question.answer_type,
    question.goal
  );
}

export function setGoalKind(id: string, answerType: number, goal: Goal, kind: number) {
  const kinds = goalKinds(answerType);
  let valid = false;
  for (let i = 0; i < kinds.length; i++) {
    if (kinds[i] === kind) {
      valid = true;
    }
  }
  if (!valid || goal.kind === kind) {
    return;
  }
  goal.kind = kind;
  if (answerType === 5 && goal.low <= 0 && goal.high <= 0) {
    goal.low = 480;
    goal.high = 480;
  }
  resetGoalFields(id, answerType, goal);
}

export function setGoalValue(
  id: string,
  answerType: number,
  goal: Goal,
  high: boolean,
  text: string
) {
  const fields = fieldsFor(id);
  if (high) {
    fields.high = text;
  } else {
    fields.low = text;
  }
  const value = goalNumber(answerType, text);
  if (value === value) {
    if (high) {
      goal.high = value;
    } else {
      goal.low = value;
    }
  }
}

export function schedule(): Schedule {
  return editor.rule.value;
}

export function setSchedule(field: string, value: string | number) {
  schedule()[field] = value;
}

export function validStartDate(): boolean {
  return startDateValue(editor.start.value) !== undefined;
}

export function setStartDate(text: string) {
  editor.start.value = text;
  const value = startDateValue(text);
  if (value !== undefined) {
    schedule().start = value;
  }
}

export function setScheduleRepeat(repeat: number) {
  const rule = schedule();
  if (repeat === rule.repeat || repeat < 1 || repeat > 6) {
    return;
  }
  if (repeat === 2) {
    rule.weekdays = 127;
  } else if (repeat === 3) {
    rule.weekdays = 0;
    rule.week_of_month = 0;
  } else if (repeat === 5 && rule.formula === "") {
    rule.formula = "days % 2 = 0";
  }
  rule.repeat = repeat;
  normalize(rule, today());
  editor.start.value = startDateText(rule.start);
}

export function setScheduleEvery(every: number) {
  const rule = schedule();
  rule.every = every;
  normalize(rule, today());
  editor.start.value = startDateText(rule.start);
}

export function scheduleAnchor(): number {
  const start = schedule().start;
  return validScheduleDate(start) ? start : today();
}

export function setMonthlyWeekday(enabled: boolean) {
  const rule = schedule();
  if (enabled === (rule.week_of_month !== 0)) {
    return;
  }
  if (!enabled) {
    rule.week_of_month = 0;
    normalize(rule, today());
    editor.start.value = startDateText(rule.start);
    return;
  }
  const anchor = scheduleAnchor(),
    day = anchor % 100,
    month = Math.floor(anchor / 100) % 100,
    year = Math.floor(anchor / 10000);
  rule.week_of_month =
    day + 7 > lastDayOfMonth(year, month) ? -1 : Math.floor((day - 1) / 7) + 1;
  rule.weekdays = 1 << weekday(dayOrdinal(anchor));
}

export function setYearlyScheduleDate(month: number, day: number) {
  const year = Math.floor(scheduleAnchor() / 10000);
  schedule().start =
    year * 10000 + month * 100 + Math.min(day, lastDayOfMonth(year, month));
  editor.start.value = startDateText(schedule().start);
}

export function setScheduleFormula(value: string) {
  const rule = schedule();
  const next = editText(rule.formula, value, formulaMaxBytes);
  if (next === rule.formula) {
    return;
  }
  rule.formula = next;
}

function halfCoins(text: string): number {
  let digits = text,
    negative = false;
  if (digits.charAt(0) === "-") {
    negative = true;
    digits = digits.slice(1);
  }
  let end = digits.indexOf(".");
  if (end < 0) {
    end = digits.length;
  }
  if (end === 0) {
    return NaN;
  }
  let whole = 0;
  for (let i = 0; i < end; i++) {
    const digit = digits.charCodeAt(i) - 48;
    if (digit < 0 || digit > 9) {
      return NaN;
    }
    whole = whole * 10 + digit;
  }
  const fraction = digits.slice(end);
  if (fraction !== "" && fraction !== ".0" && fraction !== ".5") {
    return NaN;
  }
  const value = whole * 2 + (fraction === ".5" ? 1 : 0);
  return value > 19998 ? NaN : negative ? -value : value;
}

function resolveNewQuestionIds(): boolean {
  const draft = editor.draft.value;
  const originals: Record<string, boolean> = {};
  reserveQuestions(originals, originalQuestions());
  const added: Question[] = [];
  for (let i = 0; i < draft.questions.length; i++) {
    const question = draft.questions[i];
    if (!originals[String(question.id)]) {
      added.push(question);
    }
  }
  if (!added.length) {
    return true;
  }
  // Sync can reserve an ID after the editor opened. Keep existing questions
  // intact and move only newly drafted questions that now collide.
  const reserved = storedQuestionIds(model.value, draft.id);
  const conflicts: Question[] = [];
  for (let i = 0; i < added.length; i++) {
    if (reserved[String(added[i].id)]) {
      conflicts.push(added[i]);
    }
  }
  if (!conflicts.length) {
    return true;
  }
  reserveQuestions(reserved, draft.questions);
  const replacements: Record<string, number> = {};
  const seconds = now(),
    scope = questionScope(draft.id);
  for (let i = 0; i < conflicts.length; i++) {
    const id = allocateQuestionId(reserved, seconds, scope);
    if (id === undefined) {
      return false;
    }
    replacements[String(conflicts[i].id)] = id;
  }
  const goals: GoalDrafts = { span: fieldsFor("span") };
  for (let i = 0; i < draft.questions.length; i++) {
    const question = draft.questions[i];
    const previous = fieldsFor("question-" + String(question.id));
    const replacement = replacements[String(question.id)];
    if (replacement !== undefined) {
      question.id = replacement;
    }
    const key = "question-" + String(question.id);
    goals[key] = { id: key, low: previous.low, high: previous.high };
  }
  editor.goalFields.value = goals;
  return true;
}

export function backToDetails(): boolean {
  if (state.screen.value !== "editor" || !editor.section.value) return false;
  editor.section.value = "";
  editor.revealSection.value = false;
  return true;
}

function reject(message: string, section?: EditSection): boolean {
  if (editor.before.value && section !== undefined) {
    editor.section.value = section;
    editor.revealSection.value = true;
  }
  enqueueNotification(message);
  return false;
}

export function save(onClose?: () => void): boolean {
  if (
    draftOwner !== recordOwner.value ||
    state.screen.value !== "editor" ||
    savingHabit()
  ) {
    return false;
  }
  const before = editor.before.value ? findHabit(editor.draft.value.id) : undefined;
  if (
    readStatus.value !== "ok" ||
    (editor.before.value !== "" && !before) ||
    !resolveNewQuestionIds()
  ) {
    return reject("results_write_failed");
  }
  const snapshot = draftText(),
    generation = draftGeneration;
  const value = applyHabitDraft(
    editor.draft.value,
    before,
    editor.before.value ? (JSON.parse(editor.before.value) as HabitRecord) : undefined
  );
  value.name = trim(value.name);
  if (!value.name.length) {
    return reject("name_required", "");
  }
  const all = habits();
  for (let i = 0; i < all.length; i++) {
    if (all[i].id !== value.id && equalIgnoringCase(all[i].name, value.name)) {
      return reject("name_duplicate", "");
    }
  }
  const questions: Question[] = [];
  for (let i = 0; i < value.questions.length; i++) {
    const question = value.questions[i];
    question.text = trim(question.text);
    if (question.text) {
      questions.push(question);
    }
  }
  value.questions = questions;
  value.sync_mode = hasLinkedTargets(value) ? 1 : 0;
  const target = integer(editor.target.value),
    validTarget = target === target && target >= 0 && target <= 9999;
  if (value.counter_enabled && !validTarget) {
    return reject("counter_target", "");
  }
  if (validTarget) {
    value.counter_target = target;
  }
  const coins = halfCoins(editor.coins.value);
  if (value.custom_coins && coins !== coins) {
    return reject("coins_signed_hint", "tracking_title");
  }
  if (coins === coins) {
    value.coin_halves = coins;
  }
  for (let i = 0; i < questions.length; i++) {
    const question = questions[i];
    if (
      spanRole(questions, value.span, i) === 0 &&
      question.answer_type !== 1 &&
      !validGoal(
        question.answer_type,
        question.goal,
        fieldsFor("question-" + String(question.id))
      )
    ) {
      return reject("goal_invalid", "questions_label");
    }
  }
  if (value.span && !validGoal(5, value.span_goal, fieldsFor("span"))) {
    return reject("goal_invalid", "tracking_title");
  }
  value.reminder_hour =
    editor.reminder.value === "" ? -1 : integer(editor.reminder.value);
  if (
    value.reminder_hour !== value.reminder_hour ||
    value.reminder_hour < -1 ||
    value.reminder_hour > 23
  ) {
    return reject("reminder_label", "routine_title");
  }
  const start = startDateValue(editor.start.value);
  if (start === undefined) {
    return reject("schedule_start_invalid", "routine_title");
  }
  editor.rule.value.start = start;
  if (
    !updateSchedule(
      value,
      editor.rule.value,
      today(),
      model.value.days,
      !editor.before.value
    )
  ) {
    return reject("formula_invalid", "routine_title");
  }
  const rows = patch(),
    at = now();
  value.updated_at = at;
  rows.changes = changesBetween(before, value, at, () => newId("change"));
  rows.habits.push(value);
  const durable = commit(rows, draftOwner, () => {
    if (value.deactivated && !before?.deactivated) {
      enqueueNotification("habit_archived");
    }
    if (draftGeneration !== generation || state.screen.value !== "editor") {
      return;
    }
    if (draftText() === snapshot) {
      closeEditor();
      if (onClose !== undefined) {
        onClose();
      }
    } else {
      editor.before.value = JSON.stringify(value);
      editor.baseline.value = snapshot;
    }
  });
  if (!durable && !savingHabit()) {
    enqueueNotification("results_write_failed");
  }
  return durable;
}

function savingHabit(): boolean {
  return writeStatus.value === "pending";
}

export function cancel() {
  if (hasUnsaved()) {
    state.dialog.value = "unsaved";
  } else {
    discard();
  }
}

export function discard() {
  closeEditor();
}

function closeEditor() {
  if (draftReturn === "habit" && findHabit(state.openId.value) !== undefined) {
    state.screen.value = "habit";
    state.dialog.value = "";
  } else {
    overview();
  }
}
