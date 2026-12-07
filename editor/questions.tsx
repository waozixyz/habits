import { editor,addQuestion,removeQuestion } from "./state";
import { state } from "../state";
import { t } from "../locale";
import { signedInteger } from "../shop/wallet";

export function Questions() {
  return <section>
    <p>{t(state.locale.value,"questions_label")}</p>
    {editor.draft.value.questions.map((question,index)=><div className="guide-card" key={String(question.id)}>
      <input id={`question-${question.id}`} className="field" value={question.text} aria-label={t(state.locale.value,"question_placeholder")} onInput={value=>{question.text=value;}}/>
      <div className="row">
        <p>{t(state.locale.value,question.answer_type===1 ? "answer_text" : question.answer_type===2 ? "answer_number" : question.answer_type===3 ? "answer_time" : "answer_yes_no")}</p>
        <button className="nav" onClick={()=>{question.answer_type=question.answer_type%4+1;}}>{t(state.locale.value,"answer_as")}</button>
        <button className="nav" onClick={()=>removeQuestion(index)}>{t(state.locale.value,"delete_button")}</button>
      </div>
      <div className="row">
        <button className="nav" onClick={()=>{question.goal.kind=(question.goal.kind+1)%8;}}>{t(state.locale.value,question.goal.kind===0 ? "goal_any" : question.goal.kind===1 ? "goal_at_least" : question.goal.kind===2 ? "goal_at_most" : question.goal.kind===3 ? "goal_between" : question.goal.kind===4 ? "answer_yes" : question.goal.kind===5 ? "answer_no" : question.goal.kind===6 ? "goal_above_average" : "goal_below_average")}</button>
        <input className="field" type="number" aria-label={t(state.locale.value,"goal_at_least")} value={question.goal.low} onInput={value=>{question.goal.low=signedInteger(value);}} when={question.goal.kind>=1 && question.goal.kind<=3}/>
        <input className="field" type="number" aria-label={t(state.locale.value,"goal_at_most")} value={question.goal.high} onInput={value=>{question.goal.high=signedInteger(value);}} when={question.goal.kind===2 || question.goal.kind===3}/>
      </div>
    </div>)}
    <button className="nav" disabled={editor.draft.value.questions.length>=8} onClick={addQuestion}>{t(state.locale.value,"question_add")}</button>
  </section>;
}
