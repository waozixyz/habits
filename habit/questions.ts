import type { Goal } from "../data/records";

export function goalKinds(answerType: number): number[] {
  if (answerType === 1) {
    return [];
  }
  if (answerType === 4) {
    return [0, 4, 5];
  }
  if (answerType === 5) {
    return [0, 7, 6, 1, 2, 3];
  }
  return [0, 6, 7, 1, 2, 3];
}

export function defaultGoal(answerType: number): Goal {
  return {
    kind: answerType === 2 ? 6 : answerType === 3 || answerType === 5 ? 7 : 0,
    low: 0,
    high: 0
  };
}

export function goalLabel(answerType: number, kind: number): string {
  if (kind === 0) {
    return answerType === 5 ? "span_goal_any" : "goal_any";
  }
  if (kind === 1) {
    return answerType === 3 ? "goal_after" : "goal_at_least";
  }
  if (kind === 2) {
    return answerType === 3 ? "goal_before" : "goal_at_most";
  }
  if (kind === 3) {
    return "goal_between";
  }
  if (kind === 4) {
    return "answer_yes";
  }
  if (kind === 5) {
    return "answer_no";
  }
  if (answerType === 3) {
    return kind === 6 ? "goal_later_than_average" : "goal_earlier_than_average";
  }
  if (answerType === 5) {
    return kind === 6 ? "span_goal_longer" : "span_goal_shorter";
  }
  return kind === 6 ? "goal_above_average" : "goal_below_average";
}

export function spanRole(
  questions: { answer_type: number }[],
  span: boolean,
  index: number
): number {
  if (!span) {
    return 0;
  }
  let times = 0;
  for (let i = 0; i <= index && i < questions.length; i++) {
    if (questions[i].answer_type === 3) {
      times++;
      if (i === index && times <= 2) {
        return times;
      }
    }
  }
  return 0;
}

export function hasSpanStart(questions: { answer_type: number }[]): boolean {
  for (let i = 0; i < questions.length; i++) {
    if (questions[i].answer_type === 3) {
      return true;
    }
  }
  return false;
}
