import { viewport } from "ziran";
import { Dialog, DialogActions, DialogBody } from "ziran/ui/dialog";
import { dateText, today } from "ziran/time/time";
import { state } from "../state";
import { t } from "../locale";
import { count, countFloor, findHabit, selected } from "../habit/selectors";
import { readStatus, writeStatus } from "../data/client";
import { stepCount } from "../habit/actions";
import { filled } from "ziran/text/format";
import { openEntry } from "./entries";
import "./day.css";
import { openDay } from "./navigation";
import { currentSessions } from "../links/actions";

export function CountDialog() {
  return (
    <Dialog
      id="count-dialog"
      scrollable
      open={() =>
        state.dialog.value === "count" &&
        readStatus.value === "ok" &&
        findHabit(state.openId.value) !== undefined
      }
      label={() => selected().name}
      width={() => Math.min(340, viewport().width - 32)}
      onCancel={() => {
        state.dialog.value = "";
      }}
    >
      <h2>{selected().name}</h2>
      <DialogBody>
        <p className="entry-muted">
          {state.activeDate.value === today()
            ? t(state.locale.value, "today")
            : dateText(state.activeDate.value)}
        </p>
        <p id="day-count" className="day-count">
          {count(state.openId.value, state.activeDate.value)}
        </p>
        <p className="entry-muted">
          {t(state.locale.value, "counter_target")} {selected().counter_target}
        </p>
        <div
          className="entry-controls count-actions"
          aria-busy={writeStatus.value === "pending"}
        >
          <button
            id="count-decrement"
            className="mui-tonal"
            disabled={
              writeStatus.value === "pending" ||
              count(state.openId.value, state.activeDate.value) <=
                countFloor(state.openId.value, state.activeDate.value)
            }
            onClick={() => {
              stepCount(state.openId.value, state.activeDate.value, -1);
            }}
          >
            −
          </button>
          <button
            id="count-increment"
            className="mui-tonal"
            disabled={
              writeStatus.value === "pending" ||
              count(state.openId.value, state.activeDate.value) >= 2147483646
            }
            onClick={() => {
              if (selected().questions.length) {
                openEntry("");
              } else {
                stepCount(state.openId.value, state.activeDate.value, 1);
              }
            }}
          >
            +
          </button>
        </div>
        <button
          id="count-entries"
          className="mui-outlined"
          when={selected().questions.length > 0}
          onClick={openDay}
        >
          {t(state.locale.value, "day_entries")}
        </button>
        <button
          id="count-sessions"
          className="mui-outlined"
          when={currentSessions().length > 0}
          onClick={openDay}
        >
          {filled(
            t(
              state.locale.value,
              currentSessions().length === 1
                ? "session_count_singular"
                : "session_count_plural"
            ),
            currentSessions().length
          )}
        </button>
      </DialogBody>
      <DialogActions>
        <button
          id="count-done"
          className="mui-filled"
          onClick={() => {
            state.dialog.value = "";
          }}
        >
          {t(state.locale.value, "done_button")}
        </button>
      </DialogActions>
    </Dialog>
  );
}
