import { spanRole as questionSpanRole, clockAnswerMinute } from "../habit/questions";
import { selected } from "../habit/selectors";
import { byteLength } from "ziran/text/utf8";
import { clockText } from "ziran/time/time";
import { entry, entryStart, entryEnd } from "./state";

export function spanRole(index: number): number {
  return questionSpanRole(entry.value.answers, selected().span, index);
}

export function spanLabel(role: number, otherwise: string): string {
  for (let i = 0; i < entry.value.answers.length; i++) {
    if (spanRole(i) === role) {
      return entry.value.answers[i].question;
    }
  }
  return otherwise;
}

export function answerValue(index: number): string {
  return spanRole(index) === 1
    ? entryStart.value
    : spanRole(index) === 2
      ? entryEnd.value
      : entry.value.answers[index].value;
}

export function setAnswer(index: number, value: string): void {
  if (index < 0 || index >= entry.value.answers.length) {
    return;
  }
  const answer = entry.value.answers[index];
  if (answer.answer_type === 2) {
    if (value.length > 9) {
      return;
    }
    for (let i = 0; i < value.length; i++) {
      if (value.charCodeAt(i) < 48 || value.charCodeAt(i) > 57) {
        return;
      }
    }
  } else if (answer.answer_type === 1 && byteLength(value) > 255) {
    return;
  }
  if (answer.answer_type === 3 && value !== "") {
    const minute = clockAnswerMinute(value);
    if (minute < 0) {
      return;
    }
    value = clockText(minute);
  }
  if (answer.answer_type === 4 && value !== "" && value !== "yes" && value !== "no") {
    return;
  }
  if (spanRole(index) === 1) {
    entryStart.value = value;
  } else if (spanRole(index) === 2) {
    entryEnd.value = value;
  } else {
    answer.value = value;
  }
}

export function toggleAnswer(index: number, value: string): void {
  setAnswer(index, answerValue(index) === value ? "" : value);
}
