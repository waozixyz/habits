import { state } from "../state";
import { t } from "../locale";
import { selected } from "../habit/selectors";
import { writeStatus } from "../data/client";
import { spanRole } from "../habit/questions";
import { spanText } from "../statistics/values";
import { clockText, localMinute } from "../../../../modules/time/time";
import type { Answer, EntryRecord } from "../data/records";
import { entries, openEntry, deleteEntry, finishEntry } from "./entries";

function shown(answer: Answer): boolean {
  if (answer.value === "") {
    return false;
  }
  const habit = selected();
  for (let i = 0; i < habit.questions.length; i++) {
    if (
      habit.questions[i].id === answer.id &&
      spanRole(habit.questions, habit.span, i) !== 0
    ) {
      return false;
    }
  }
  return true;
}

function when(row: EntryRecord): string {
  const start = clockText(localMinute(row.started_at) - 1);
  if (!selected().span) {
    return start;
  }
  if (row.ended_at === 0) {
    return start + " - " + t(state.locale.value, "span_running");
  }
  return (
    start +
    " - " +
    clockText(localMinute(row.ended_at) - 1) +
    " · " +
    spanText(Math.floor((row.ended_at - row.started_at) / 60))
  );
}

export function EntryList() {
  return (
    <section when={selected().span || selected().questions.length > 0}>
      <h2 className="mui-h6">{t(state.locale.value, "day_entries")}</h2>
      {entries().map((row) => (
        <div id={`entry-${row.id}`} className="guide-card" key={row.id}>
          <p>{when(row)}</p>
          {row.answers.map((answer) => (
            <div when={shown(answer)}>
              <p className="entry-muted">{answer.question}</p>
              <p className="entry-value">
                {answer.answer_type === 4
                  ? t(
                      state.locale.value,
                      answer.value === "yes" ? "answer_yes" : "answer_no"
                    )
                  : answer.value}
              </p>
            </div>
          ))}
          <div className="entry-controls">
            <button
              id={`edit-entry-${row.id}`}
              className="nav"
              onClick={() => openEntry(row.id)}
            >
              {t(state.locale.value, "edit_title")}
            </button>
            <button
              id={`finish-entry-${row.id}`}
              className="nav"
              when={selected().span && row.ended_at === 0}
              disabled={writeStatus.value === "pending"}
              onClick={() => {
                finishEntry(row.id);
              }}
            >
              {t(state.locale.value, "span_end_now")}
            </button>
            <button
              id={`delete-entry-${row.id}`}
              className="nav"
              disabled={writeStatus.value === "pending"}
              onClick={() => {
                deleteEntry(row.id);
              }}
            >
              {t(state.locale.value, "delete_button")}
            </button>
          </div>
        </div>
      ))}
      <button id="entry-add" className="action primary" onClick={() => openEntry("")}>
        {t(state.locale.value, "entry_add")}
      </button>
    </section>
  );
}
