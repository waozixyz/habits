import { filled } from "ziran/text/format";
import { Icon } from "ziran/icons/icon";
import { state } from "../state";
import { t } from "../locale";
import { links, linkWriteStatus } from "../links/client";
import { canEditSession } from "../links/sessions";
import { roundSeconds } from "../links/rules";
import type { HoldPoint } from "./practice-chart";
import {
  holdDraft,
  selectedHold,
  selectHold,
  editHold,
  commitHold
} from "./practice-state";

const pageSize = 4;
const pending = () => linkWriteStatus.value === "pending";
const label = (key: string) => t(state.locale.value, key);

function HoldEditor() {
  const draft = holdDraft.value;
  if (!draft) {
    return <div />;
  }
  const value = roundSeconds(draft.text);
  return (
    <div className="hold-editor">
      {draft.removing ? (
        <p>
          {label("delete_button")} · {draft.point.label}
          {draft.point.hold.session.rounds.length === 1
            ? " · " + filled(label("session_count_singular"), 1)
            : ""}
          ?
        </p>
      ) : (
        <div className="round-editor">
          <input
            id="statistics-hold-seconds"
            className="field"
            type="text"
            inputMode="numeric"
            maxLength={3}
            pattern="[0-9]{1,3}"
            value={draft.text}
            disabled={pending()}
            aria-label={draft.point.label}
            aria-invalid={value !== value}
            onInput={(text) => {
              draft.text = text;
              draft.error = false;
            }}
            onKeyDown={(event) => {
              if (event.key === "Enter" && value === value) {
                commitHold();
                return true;
              }
              if (event.key === "Escape" && !pending()) {
                holdDraft.value = undefined;
                return true;
              }
              return false;
            }}
          />
          <button
            className="mui-filled"
            id="statistics-hold-save"
            disabled={pending() || value !== value}
            onClick={commitHold}
          >
            {label("save_button")}
          </button>
        </div>
      )}
      <div className="entry-controls">
        {draft.removing ? (
          <button
            className="mui-tonal"
            id="statistics-hold-confirm"
            disabled={pending()}
            onClick={commitHold}
          >
            {label("delete_button")}
          </button>
        ) : undefined}
        <button
          id="statistics-hold-cancel"
          className="mui-text"
          disabled={pending()}
          onClick={() => {
            holdDraft.value = undefined;
          }}
        >
          {label("cancel_button")}
        </button>
        {!draft.removing ? (
          <button
            className="mui-text"
            id="statistics-hold-delete"
            disabled={pending()}
            onClick={() => {
              draft.removing = true;
            }}
          >
            {label("delete_button")}
          </button>
        ) : undefined}
      </div>
      <p className="round-error" role="alert" when={draft.error}>
        {label("results_write_failed")}
      </p>
    </div>
  );
}

// Display newest first. A graph tap brings its page into view, including
// rounds that overlap completely at a small screen width.
export function holdList(points: HoldPoint[]) {
  const count = points.length;
  if (!count) {
    return <div />;
  }
  if (holdDraft.value) {
    return <HoldEditor />;
  }
  const selected = selectedHold.value;
  const page =
    selected < 0 || selected >= count
      ? 0
      : Math.floor((count - 1 - selected) / pageSize);
  const end = count - page * pageSize;
  const rows: HoldPoint[] = [];
  for (let i = end - 1; i >= 0 && rows.length < pageSize; i--) {
    rows.push(points[i]);
  }
  return (
    <div className="hold-list">
      {rows.map((point, offset) => (
        <button
          className="mui-tonal hold-row"
          id={`statistics-round-${end - 1 - offset}`}
          key={end - 1 - offset}
          aria-pressed={selected === end - 1 - offset}
          disabled={pending()}
          onClick={() => editHold(point, end - 1 - offset)}
        >
          <span>{point.label}</span>
          {canEditSession(links.value, point.hold.session, true) ? (
            <Icon id={() => 7} size={18} label={() => label("entry_edit")} />
          ) : undefined}
        </button>
      ))}
      <div className="entry-controls" when={count > pageSize}>
        <button
          className="mui-text"
          id="statistics-rounds-back"
          aria-label={label("back_button")}
          disabled={page === 0}
          onClick={() => selectHold(end + pageSize - 1)}
        >
          ‹
        </button>
        <p>
          {page + 1} / {Math.ceil(count / pageSize)}
        </p>
        <button
          className="mui-text"
          id="statistics-rounds-next"
          aria-label={label("next_button")}
          disabled={end <= pageSize}
          onClick={() => selectHold(end - pageSize - 1)}
        >
          ›
        </button>
      </div>
    </div>
  );
}
