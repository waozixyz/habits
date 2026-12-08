import { state } from "../state";
import { t } from "../locale";
import {
  localDate,
  localMinute,
  dateText,
  clockText
} from "../../../../modules/time/time";
import { statistics } from "./state";
import { changeText } from "./change-text";

export function Changes() {
  return (
    <section
      className="statistics-section"
      when={statistics().habit !== undefined && statistics().changes.length > 0}
    >
      <h2>{t(state.locale.value, "changes_title")}</h2>
      <div className="statistics-changes">
        {statistics().changes.map((row) => (
          <div
            className="statistics-change"
            key={row.id}
            when={changeText(row, (key) => t(state.locale.value, key)) !== ""}
          >
            <p className="statistics-change-date">
              {dateText(localDate(row.changed_at))}{" "}
              {clockText(localMinute(row.changed_at) - 1)}
            </p>
            <p>{changeText(row, (key) => t(state.locale.value, key))}</p>
            <div className="statistics-rule" />
          </div>
        ))}
      </div>
    </section>
  );
}
