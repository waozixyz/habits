import type { Answer, Question } from "../records";
import { objects, number, text } from "./values";

const answerNames = ["", "text", "number", "time", "yes_no"];
const goalNames = [
  "",
  "at_least",
  "at_most",
  "between",
  "yes",
  "no",
  "above_average",
  "below_average"
];

function named(names: string[], value: unknown, initial: number): number {
  for (let i = 0; i < names.length; i++) {
    if (names[i] === value) {
      return i;
    }
  }
  return initial;
}

export function decodeQuestions(value: string): Question[] {
  const source = objects(value),
    rows: Question[] = [];
  for (let i = 0; i < source.length; i++) {
    const q = source[i];
    rows.push({
      id: number(q.id, 0),
      answer_type: named(answerNames, q.type, 1),
      text: text(q.text, ""),
      goal: {
        kind: named(goalNames, q.goal, 0),
        low: number(q.low, 0),
        high: number(q.high, 0)
      }
    });
  }
  return rows;
}

export function decodeAnswers(value: string): Answer[] {
  const source = objects(value),
    rows: Answer[] = [];
  for (let i = 0; i < source.length; i++) {
    const a = source[i];
    rows.push({
      id: number(a.id, 0),
      answer_type: named(answerNames, a.type, 1),
      question: text(a.question, ""),
      value: text(a.value, "")
    });
  }
  return rows;
}

export function encodeQuestions(questions: Question[]): string | undefined {
  const rows: Record<string, unknown>[] = [];
  for (let i = 0; i < questions.length; i++) {
    const q = questions[i];
    if (q.answer_type < 1 || q.answer_type > 4 || q.goal.kind < 0 || q.goal.kind > 7) {
      return undefined;
    }
    rows.push({
      id: q.id,
      type: answerNames[q.answer_type],
      text: q.text,
      goal: goalNames[q.goal.kind],
      low: q.goal.low,
      high: q.goal.high
    });
  }
  return JSON.stringify(rows);
}

export function encodeAnswers(answers: Answer[]): string | undefined {
  const rows: Record<string, unknown>[] = [];
  for (let i = 0; i < answers.length; i++) {
    const a = answers[i];
    if (a.answer_type < 1 || a.answer_type > 4) {
      return undefined;
    }
    rows.push({
      id: a.id,
      type: answerNames[a.answer_type],
      question: a.question,
      value: a.value
    });
  }
  return JSON.stringify(rows);
}
