import type { Question, Records } from "../data/records";

export type QuestionIds = Record<string, boolean>;

const lastAllocated: Record<string, number> = {};

export function reserveQuestions(ids: QuestionIds, questions: Question[]) {
  for (let i = 0; i < questions.length; i++) {
    ids[String(questions[i].id)] = true;
  }
}

export function storedQuestionIds(records: Records, habitId: string): QuestionIds {
  const ids: QuestionIds = {};
  for (let i = 0; i < records.habits.length; i++) {
    const habit = records.habits[i];
    if (habit.id === habitId) {
      reserveQuestions(ids, habit.questions);
    }
  }
  for (let i = 0; i < records.entries.length; i++) {
    const entry = records.entries[i];
    if (entry.habit_id === habitId) {
      for (let j = 0; j < entry.answers.length; j++) {
        ids[String(entry.answers[j].id)] = true;
      }
    }
  }
  for (let i = 0; i < records.changes.length; i++) {
    const change = records.changes[i];
    if (change.habit_id === habitId) {
      ids[String(change.question)] = true;
    }
  }
  return ids;
}

export function allocateQuestionId(
  reserved: QuestionIds,
  seconds: number,
  scope: string
): number | undefined {
  // Preserve the original timestamp scale and ordering after clock rollback.
  // Process-local allocations also cover drafts discarded before any write.
  const key = "$" + scope;
  let highest = lastAllocated[key] || 0;
  const ids = Object.keys(reserved);
  for (let i = 0; i < ids.length; i++) {
    highest = Math.max(highest, Number(ids[i]));
  }
  const id = Math.max(Math.floor(seconds * 1000), highest + 1);
  if (!(id <= 9007199254740991)) {
    return undefined;
  }
  lastAllocated[key] = id;
  return id;
}
