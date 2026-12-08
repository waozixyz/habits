import { viewport } from "ziran/ui";
import type { LinkDay } from "../data/records";
import { state } from "../state";
import { t } from "../locale";
import { selected } from "../habit/selectors";
import { IconButton } from "../components/icon-button";
import { links, linkWriteStatus } from "./client";
import { currentSessions, changeSession } from "./actions";
import { sessionText } from "./sessions";
import { RoundRow } from "./round-row";
import { SessionChart, roundIndexes } from "./session-chart";
import "./sessions.css";

function text(value: LinkDay) {
  return sessionText(links.value, value, (key) => t(state.locale.value, key));
}

function groups(): LinkDay[][] {
  const rows = currentSessions(),
    result: LinkDay[][] = [];
  for (let i = 0; i < rows.length; i++) {
    if (i === 0 || rows[i - 1].activity !== rows[i].activity) {
      result.push([]);
    }
    result[result.length - 1].push(rows[i]);
  }
  return result;
}

export function SessionList() {
  return (
    <section
      id="linked-sessions"
      width={Math.max(0, Math.min(680, viewport().width - 32))}
      when={selected().sync_activity !== 0}
    >
      <p className="entry-muted" when={currentSessions().length === 0}>
        {t(state.locale.value, "no_sessions")}
      </p>
      <p role="alert" when={linkWriteStatus.value !== "ok"}>
        {t(state.locale.value, "results_write_failed")}
      </p>
      {groups().map((group) => (
        <article className="linked-group" key={`practice-${group[0].activity}`}>
          <h2>{text(group[0]).title}</h2>
          {group.map((session) => (
            <section
              id={`linked-session-${session.id}`}
              className="linked-session"
              key={session.id}
            >
              <div className="session-heading">
                <p>{text(session).time}</p>
                <p className="session-summary">{text(session).summary}</p>
                <IconButton
                  id={`delete-session-${session.id}`}
                  icon={115}
                  label={() => t(state.locale.value, "delete_button")}
                  onClick={() => {
                    changeSession(session.id, -1, "delete-session");
                  }}
                />
              </div>
              <p
                className="session-details entry-muted"
                when={text(session).details !== ""}
              >
                {text(session).details}
              </p>
              <div when={text(session).rounds > 0}>
                <SessionChart session={() => session} />
                {roundIndexes(session).map((index) => (
                  <RoundRow session={() => session} index={index} />
                ))}
              </div>
            </section>
          ))}
        </article>
      ))}
    </section>
  );
}
