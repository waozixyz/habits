import { Icon } from "ziran/icons/icon";
import { state } from "../state";
import { t } from "../locale";
import { selected } from "../habit/selectors";
import { writeStatus } from "../data/client";
import { spanRole } from "../habit/questions";
import { spanText } from "../statistics/values";
import { clockText, localMinute } from "ziran/time/time";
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
    <section
      className="day-entries"
      when={selected().span || selected().questions.length > 0}
    >
      <div className="day-entries-header">
        <h2>{t(state.locale.value, "day_entries")}</h2>
        <button id="entry-add" className="mui-filled" onClick={() => openEntry("")}>
          {t(state.locale.value, "entry_add")}
        </button>
      </div>
      <div className="day-entry-list">
        {entries().map((row) => (
          <article id={`entry-${row.id}`} className="day-entry" key={row.id}>
            <div className="day-entry-header">
              <p>{when(row)}</p>
              <div className="day-entry-actions">
                <button
                  id={`edit-entry-${row.id}`}
                  className="icon-button"
                  aria-label={t(state.locale.value, "entry_edit")}
                  title={t(state.locale.value, "entry_edit")}
                  onClick={() => openEntry(row.id)}
                >
                  <Icon id={() => 39} size={19} label={() => ""} />
                </button>
                <button
                  id={`delete-entry-${row.id}`}
                  className="icon-button day-entry-trash"
                  aria-label={
                    t(state.locale.value, "delete_button") + " · " + when(row)
                  }
                  title={t(state.locale.value, "delete_button")}
                  disabled={writeStatus.value === "pending"}
                  onClick={() => {
                    deleteEntry(row.id);
                  }}
                >
                  <Icon id={() => 115} size={19} label={() => ""} />
                </button>
              </div>
            </div>
            {row.answers.map((answer) => (
              <div
                className="day-entry-answer"
                key={String(answer.id)}
                when={shown(answer)}
              >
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
            <button
              id={`finish-entry-${row.id}`}
              className="mui-tonal day-entry-finish"
              when={selected().span && row.ended_at === 0}
              disabled={writeStatus.value === "pending"}
              onClick={() => {
                finishEntry(row.id);
              }}
            >
              {t(state.locale.value, "span_end_now")}
            </button>
          </article>
        ))}
      </div>
    </section>
  );
}
