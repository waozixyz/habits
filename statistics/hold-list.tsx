import { viewport } from "ziran";
import { Dialog } from "ziran/ui/dialog";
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
  closeHold,
  commitHold
} from "./practice-state";

const pageSize = 4;
const pending = () => linkWriteStatus.value === "pending";
const label = (key: string) => t(state.locale.value, key);

function secondsLabel() {
  const unit = label("results_metric_seconds");
  return label("answer_time") + " (" + filled(unit, 1) + "–" + filled(unit, 999) + ")";
}

function cancel() {
  if (!pending()) {
    closeHold();
  }
}

export function HoldEditor() {
  const draft = holdDraft.value;
  if (!draft) {
    return null;
  }
  const round = filled(label("round_number_label"), draft.point.hold.round + 1);
  const invalid = () => {
    const seconds = roundSeconds(draft.text);
    return seconds !== seconds;
  };
  return (
    <Dialog
      id="statistics-hold-dialog"
      open={() => state.dialog.value === "hold"}
      label={() => round}
      closeLabel={() => label("close_button")}
      width={() => Math.min(380, viewport().width - 32)}
      onCancel={cancel}
      scrollable
    >
      <h2>
        {draft.removing
          ? label("delete_button") + " · " + round + "?"
          : label("entry_edit")}
      </h2>
      <div className="hold-editor">
        <p>{draft.point.label}</p>
        {draft.removing ? (
          <div>
            {draft.point.hold.session.rounds.length === 1 ? (
              <p>
                {label("delete_button")} · {filled(label("session_count_singular"), 1)}?
              </p>
            ) : undefined}
            <div className="entry-controls">
              <button
                className="mui-filled mui-error"
                id="statistics-hold-confirm"
                disabled={pending()}
                onClick={commitHold}
              >
                {label("delete_button")}
              </button>
              <button
                className="mui-text"
                id="statistics-hold-cancel"
                disabled={pending()}
                onClick={cancel}
              >
                {label("cancel_button")}
              </button>
            </div>
          </div>
        ) : (
          <div className="hold-fields">
            <label htmlFor="statistics-hold-seconds">{secondsLabel()}</label>
            <input
              id="statistics-hold-seconds"
              className="field"
              type="text"
              inputMode="numeric"
              maxLength={3}
              pattern="[0-9]{1,3}"
              value={draft.text}
              disabled={pending()}
              aria-label={secondsLabel()}
              aria-invalid={invalid()}
              onInput={(text) => {
                draft.text = text;
                draft.error = false;
              }}
              onKeyDown={(event) => {
                if (event.key === "Enter" && !invalid()) {
                  commitHold();
                  return true;
                }
                if (event.key === "Escape") {
                  cancel();
                  return true;
                }
                return false;
              }}
            />
            <button
              className="mui-filled"
              id="statistics-hold-save"
              disabled={pending() || invalid()}
              onClick={commitHold}
            >
              {label("save_button")}
            </button>
            <div className="entry-controls">
              <button
                className="mui-text"
                id="statistics-hold-cancel"
                disabled={pending()}
                onClick={cancel}
              >
                {label("cancel_button")}
              </button>
              <button
                className="mui-text mui-error"
                id="statistics-hold-delete"
                disabled={pending()}
                onClick={() => {
                  draft.removing = true;
                }}
              >
                {label("delete_button")}
              </button>
            </div>
          </div>
        )}
        <p className="round-error" role="alert" when={draft.error}>
          {label("results_write_failed")}
        </p>
      </div>
    </Dialog>
  );
}

// Display newest first. A graph tap brings its page into view, including
// rounds that overlap completely at a small screen width.
export function holdList(points: HoldPoint[]) {
  const count = points.length;
  if (!count) {
    return <div />;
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
