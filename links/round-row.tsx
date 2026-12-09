import { state } from "../state";
import { t } from "../locale";
import { filled } from "../../../../modules/text/format";
import { IconButton } from "../components/icon-button";
import type { LinkDay } from "../data/records";
import { roundSeconds } from "./rules";
import { beginRound, changeSession, saveRound } from "./actions";
import { links } from "./client";
import { canEditSession, sessionId } from "./sessions";
import {
  roundEdit,
  roundActive,
  roundEditing,
  roundInput,
  setRoundText,
  cancelRound
} from "./round-state";

export function RoundRow(props: { session: () => LinkDay; index: number }) {
  const id = () => sessionId(props.session()),
    editing = () => roundEditing(id(), props.index);
  return (
    <div id={`session-${id()}-round-${props.index}`} className="session-round">
      <p className="round-label">
        {filled(t(state.locale.value, "round_number_label"), props.index + 1)}
      </p>
      <p className="round-value" when={!editing()}>
        {filled(
          t(state.locale.value, "results_metric_seconds"),
          props.session().rounds[props.index]
        )}
      </p>
      <div
        className="round-actions"
        when={!roundActive() && canEditSession(links.value, props.session(), true)}
      >
        <IconButton
          id={`edit-round-${id()}-${props.index}`}
          icon={7}
          label={() => t(state.locale.value, "edit_title")}
          onClick={() => beginRound(id(), props.index)}
        />
        <IconButton
          id={`delete-round-${id()}-${props.index}`}
          icon={115}
          label={() => t(state.locale.value, "delete_button")}
          onClick={() => {
            changeSession(id(), props.index, "delete-round");
          }}
        />
      </div>
      <div className="round-editor" when={editing()}>
        <input
          id={roundInput(id(), props.index)}
          className="field"
          type="text"
          inputMode="numeric"
          maxLength={3}
          pattern="[0-9]{1,3}"
          aria-label={filled(
            t(state.locale.value, "round_number_label"),
            props.index + 1
          )}
          aria-invalid={
            roundSeconds(roundEdit.value.text) !== roundSeconds(roundEdit.value.text)
          }
          value={roundEdit.value.text}
          onInput={setRoundText}
          onKeyDown={(event) => {
            if (event.key === "Escape") {
              cancelRound();
              return true;
            }
            if (event.key === "Enter") {
              saveRound();
              return true;
            }
            return false;
          }}
        />
        <button
          id={`save-round-${id()}-${props.index}`}
          className="mui-filled"
          disabled={
            roundSeconds(roundEdit.value.text) !== roundSeconds(roundEdit.value.text)
          }
          onClick={() => {
            saveRound();
          }}
        >
          {t(state.locale.value, "save_button")}
        </button>
        <button
          id={`cancel-round-${id()}-${props.index}`}
          className="mui-text"
          onClick={cancelRound}
        >
          {t(state.locale.value, "cancel_button")}
        </button>
      </div>
      <p className="round-error" role="alert" when={editing() && roundEdit.value.error}>
        {t(state.locale.value, "results_write_failed")}
      </p>
    </div>
  );
}
