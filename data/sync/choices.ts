import type { Answer, Question } from "../records";

const answerNames = ["","text","number","time","yes_no"];
const goalNames = ["","at_least","at_most","between","yes","no","above_average","below_average"];
export function encodeQuestions(questions:Question[]): string | undefined {
  const rows:Record<string,unknown>[] = [];
  for (let i=0;i<questions.length;i++) {
    const q = questions[i];
    if (q.answer_type < 1 || q.answer_type > 4 || q.goal.kind < 0 || q.goal.kind > 7) return undefined;
    rows.push({id:q.id,type:answerNames[q.answer_type],text:q.text,goal:goalNames[q.goal.kind],low:q.goal.low,high:q.goal.high});
  }
  return JSON.stringify(rows);
}
export function encodeAnswers(answers:Answer[]): string | undefined {
  const rows:Record<string,unknown>[] = [];
  for (let i=0;i<answers.length;i++) {
    const a = answers[i];
    if (a.answer_type < 1 || a.answer_type > 4) return undefined;
    rows.push({id:a.id,type:answerNames[a.answer_type],question:a.question,value:a.value});
  }
  return JSON.stringify(rows);
}
