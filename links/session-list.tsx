import { viewport } from "ziran";
import type { LinkDay } from "../data/records";
import { state } from "../state";
import { t } from "../locale";
import { selected } from "../habit/selectors";
import { IconButton } from "../components/icon-button";
import { links, linkWriteStatus } from "./client";
import { currentSessions, changeSession } from "./actions";
import { canEditSession, sessionId, sessionText } from "./sessions";
import { hasLinkedTargets } from "./targets";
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
    if (
      i === 0 ||
      rows[i - 1].app !== rows[i].app ||
      rows[i - 1].source !== rows[i].source ||
      rows[i - 1].activity !== rows[i].activity
    ) {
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
      when={hasLinkedTargets(selected())}
    >
      <p className="entry-muted" when={currentSessions().length === 0}>
        {t(state.locale.value, "no_sessions")}
      </p>
      <p
        role="alert"
        when={linkWriteStatus.value !== "ok" && linkWriteStatus.value !== "pending"}
      >
        {t(state.locale.value, "results_write_failed")}
      </p>
      {groups().map((group) => (
        <article
          className="linked-group"
          key={`${group[0].app || ""}-${group[0].source}-${group[0].activity}`}
        >
          <h2>{text(group[0]).title}</h2>
          {group.map((session) => (
            <section
              id={`linked-session-${sessionId(session)}`}
              className={
                session === group[0]
                  ? "linked-session"
                  : "linked-session linked-session-divider"
              }
              key={sessionId(session)}
            >
              <div className="session-heading">
                <p>{text(session).time}</p>
                <p className="session-summary">{text(session).summary}</p>
                <div when={canEditSession(links.value, session, false)}>
                  <IconButton
                    id={`delete-session-${sessionId(session)}`}
                    icon={115}
                    label={() => t(state.locale.value, "delete_button")}
                    onClick={() => {
                      changeSession(sessionId(session), -1, "delete-session");
                    }}
                  />
                </div>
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
