import { editor,addQuestion,removeQuestion,setAnswerType } from "./state";
import { state } from "../state";
import { t } from "../locale";
import { GoalFields } from "./goal-fields";
import { spanRole } from "./goals";

export function Questions() {
  return <section className="questions">
    <h2 className="editor-label">{t(state.locale.value,"questions_label")}</h2>
    {editor.draft.value.questions.map((question,index)=><div className="question-card" key={String(question.id)}>
      <input id={`question-${question.id}`} className="field question-prompt" value={question.text} aria-label={t(state.locale.value,"question_placeholder")} onInput={value=>{question.text=value;}}/>
      <div className="editor-control">
        <p>{t(state.locale.value,"answer_as")}</p>
        <button id={`question-${question.id}-type`} className="nav" onClick={()=>setAnswerType(question)}>{t(state.locale.value,question.answer_type===1 ? "answer_text" : question.answer_type===2 ? "answer_number" : question.answer_type===3 ? "answer_time" : "answer_yes_no")}</button>
        <button id={`question-${question.id}-remove`} className="nav" onClick={()=>removeQuestion(index)} aria-label={t(state.locale.value,"delete_button")}>−</button>
      </div>
      <div when={spanRole(editor.draft.value.questions,editor.draft.value.span,index)===0 && question.answer_type!==1}>
        <GoalFields id={`question-${question.id}`} answerType={question.answer_type} goal={()=>question.goal}/>
      </div>
      <div when={spanRole(editor.draft.value.questions,editor.draft.value.span,index)===1}>
        <GoalFields id="span" answerType={5} goal={()=>editor.draft.value.span_goal}/>
      </div>
    </div>)}
    <button id="add-question" className="nav add-question" disabled={editor.draft.value.questions.length>=8} onClick={addQuestion}>{t(state.locale.value,"question_add")}</button>
  </section>;
}
