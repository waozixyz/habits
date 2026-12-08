import { state } from "../state";
import { t } from "../locale";
import { selected } from "../habit/selectors";
import { entry, entryStart, entryEnd } from "./state";
import { answerValue, setAnswer, toggleAnswer, spanRole, spanLabel } from "./answers";
import { TimeField } from "./time-field";
import { saveEntry } from "./entries";
import { clockText, localMinute, now } from "../../../../modules/time/time";

function firstInput(index: number): boolean {
  for (let i = 0; i < entry.value.answers.length; i++) {
    if (
      entry.value.answers[i].answer_type === 1 ||
      entry.value.answers[i].answer_type === 2
    ) {
      return i === index;
    }
  }
  return false;
}

export function EntryAnswers() {
  return (
    <div className="entry-answers">
      <div className="entry-answer" when={selected().span}>
        <label htmlFor="entry-start">
          {spanLabel(1, t(state.locale.value, "span_start"))}
        </label>
        <TimeField
          id="entry-start"
          label={() => spanLabel(1, t(state.locale.value, "span_start"))}
          value={() => entryStart.value}
          onChange={(value) => {
            entryStart.value = value;
          }}
        />
      </div>
      <div className="entry-answer" when={selected().span}>
        <label htmlFor="entry-end">
          {spanLabel(2, t(state.locale.value, "span_end"))}
        </label>
        <div className="entry-controls">
          <TimeField
            id="entry-end"
            label={() => spanLabel(2, t(state.locale.value, "span_end"))}
            value={() => entryEnd.value}
            onChange={(value) => {
              entryEnd.value = value;
            }}
            clearable
            running
          />
          <button
            id="entry-end-now"
            className="nav"
            onClick={() => {
              entryEnd.value = clockText(localMinute(now()) - 1);
            }}
          >
            {t(state.locale.value, "statistics_now_label")}
          </button>
        </div>
        <p className="entry-muted" when={entryEnd.value === ""}>
          {t(state.locale.value, "span_running")}
        </p>
      </div>
      {entry.value.answers.map((answer, index) => (
        <div
          className="entry-answer"
          key={String(answer.id)}
          when={spanRole(index) === 0}
        >
          <label htmlFor={`entry-answer-${answer.id}`}>{answer.question}</label>
          <input
            id={`entry-answer-${answer.id}`}
            className="field"
            type="text"
            inputMode={answer.answer_type === 2 ? "numeric" : "text"}
            autoFocus={firstInput(index)}
            maxLength={answer.answer_type === 2 ? 9 : 255}
            aria-label={answer.question}
            value={answerValue(index)}
            when={answer.answer_type === 1 || answer.answer_type === 2}
            onInput={(value: string) => setAnswer(index, value)}
            onKeyDown={(event) => {
              if (event.key !== "Enter") {
                return false;
              }
              saveEntry();
              return true;
            }}
          />
          <div when={answer.answer_type === 3}>
            <TimeField
              id={`entry-answer-${answer.id}`}
              label={() => answer.question}
              value={() => answerValue(index)}
              onChange={(value) => setAnswer(index, value)}
              clearable
            />
          </div>
          <div
            id={`entry-answer-${answer.id}`}
            className="entry-controls"
            role="group"
            aria-label={answer.question}
            when={answer.answer_type === 4}
          >
            {["yes", "no"].map((value) => (
              <button
                id={`entry-answer-${answer.id}-${value}`}
                className={answerValue(index) === value ? "mui-filled" : "mui-tonal"}
                aria-pressed={answerValue(index) === value}
                onClick={() => toggleAnswer(index, value)}
              >
                {t(state.locale.value, value === "yes" ? "answer_yes" : "answer_no")}
              </button>
            ))}
          </div>
        </div>
      ))}
    </div>
  );
}
