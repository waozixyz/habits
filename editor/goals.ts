import type { Goal } from "../data/records";
import { integer } from "../../../../modules/text/ascii";
import { clockText } from "../../../../modules/time/time";

export interface GoalFields {
  id: string;
  low: string;
  high: string;
}

export function goalText(answerType: number, value: number): string {
  if (answerType === 3) {
    return clockText(value);
  }
  if (answerType === 5) {
    return (
      String(Math.floor(value / 60)) +
      ":" +
      (value % 60 < 10 ? "0" : "") +
      String(value % 60)
    );
  }
  return String(value);
}

export function goalNumber(answerType: number, text: string): number {
  for (let i = 0; i < text.length; i++) {
    const code = text.charCodeAt(i);
    if (
      (code < 48 || code > 57) &&
      !((answerType === 3 || answerType === 5) && code === 58)
    ) {
      return NaN;
    }
  }
  if (answerType === 3 || answerType === 5) {
    const colon = text.indexOf(":"),
      hours = integer(text.slice(0, colon)),
      minutes = integer(text.slice(colon + 1));
    if (
      colon < 1 ||
      colon > (answerType === 3 ? 2 : 3) ||
      text.length - colon !== 3 ||
      hours !== hours ||
      minutes !== minutes ||
      hours < 0 ||
      hours > (answerType === 3 ? 23 : 999) ||
      minutes < 0 ||
      minutes > 59
    ) {
      return NaN;
    }
    return hours * 60 + minutes;
  }
  const value = integer(text);
  return text.length > 9 || value < 0 ? NaN : value;
}

export function goalFields(id: string, answerType: number, goal: Goal): GoalFields {
  return {
    id,
    low: goalText(answerType, goal.low),
    high: goalText(answerType, goal.high)
  };
}

export function validGoal(answerType: number, goal: Goal, fields: GoalFields): boolean {
  const low = goalNumber(answerType, fields.low),
    high = goalNumber(answerType, fields.high);
  if ((goal.kind === 1 || goal.kind === 3) && low !== low) {
    return false;
  }
  if ((goal.kind === 2 || goal.kind === 3) && high !== high) {
    return false;
  }
  return true;
}
