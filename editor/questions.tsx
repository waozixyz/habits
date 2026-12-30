import { TextField } from "ziran/mui/text-field";
import {
  editor,
  addQuestion,
  removeQuestion,
  setAnswerType,
  setQuestionText
} from "./state";
import { state } from "../state";
import { t } from "../locale";
import { GoalFields } from "./goal-fields";
import { integer } from "ziran/text/ascii";
import { spanRole } from "../habit/questions";

export function Questions() {
  return (
    <section className="questions">
      <h2 className="editor-label">{t(state.locale.value, "questions_label")}</h2>
      {editor.draft.value.questions.map((question, index) => (
        <div className="question-card" key={String(question.id)}>
          <TextField
            id={`question-${question.id}`}
            value={() => question.text}
            label={() => t(state.locale.value, "question_placeholder")}
            onInput={(value) => setQuestionText(question, value)}
          />
          <div className="editor-control">
            <label htmlFor={`question-${question.id}-type`}>
              {t(state.locale.value, "answer_as")}
            </label>
            <select
              id={`question-${question.id}-type`}
              className="nav editor-select"
              value={question.answer_type}
              onInput={(value) => setAnswerType(question, integer(value))}
            >
              {[1, 2, 3, 4].map((type) => (
                <option value={type}>
                  {t(
                    state.locale.value,
                    type === 1
                      ? "answer_text"
                      : type === 2
                        ? "answer_number"
                        : type === 3
                          ? "answer_time"
                          : "answer_yes_no"
                  )}
                </option>
              ))}
            </select>
            <button
              id={`question-${question.id}-remove`}
              className="nav mui-icon-button"
              onClick={() => removeQuestion(index)}
              aria-label={t(state.locale.value, "delete_button")}
            >
              −
            </button>
          </div>
          <div
            when={
              spanRole(editor.draft.value.questions, editor.draft.value.span, index) ===
                0 && question.answer_type !== 1
            }
          >
            <GoalFields
              id={`question-${question.id}`}
              answerType={question.answer_type}
              goal={() => question.goal}
            />
          </div>
          <div
            when={
              spanRole(editor.draft.value.questions, editor.draft.value.span, index) ===
              1
            }
          >
            <GoalFields
              id="span"
              answerType={5}
              goal={() => editor.draft.value.span_goal}
            />
          </div>
        </div>
      ))}
      <button
        id="add-question"
        className="nav add-question mui-outlined"
        disabled={editor.draft.value.questions.length >= 8}
        onClick={addQuestion}
      >
        {t(state.locale.value, "question_add")}
      </button>
    </section>
  );
}
