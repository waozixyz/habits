import { state } from "../state";
import { t } from "../locale";
import { selected, count, countFloor } from "../habit/selectors";
import { stepCount } from "../habit/actions";
import { openEntry } from "../day/entries";
import { EntryList } from "../day/entry-list";
import { dateText } from "../../../../modules/time/time";
import { SessionList } from "../links/session-list";

export function Day() {
  return (
    <section when={state.screen.value === "day" && state.openId.value !== ""}>
      <button
        id="day-back"
        className="nav"
        onClick={() => {
          state.dialog.value = "";
          state.screen.value = state.dayReturn.value;
        }}
      >
        {t(state.locale.value, "back_button")}
      </button>
      <h1 className="title">{selected().name}</h1>
      <p>{dateText(state.activeDate.value)}</p>
      <EntryList />
      <SessionList />
      <div className="row" when={selected().counter_enabled}>
        <button
          id="day-decrement"
          className="nav"
          disabled={
            count(state.openId.value, state.activeDate.value) <=
            countFloor(state.openId.value, state.activeDate.value)
          }
          onClick={() => {
            stepCount(state.openId.value, state.activeDate.value, -1);
          }}
        >
          −
        </button>
        <p>
          {count(state.openId.value, state.activeDate.value)} /{" "}
          {selected().counter_target}
        </p>
        <button
          id="day-increment"
          className="nav"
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
    </section>
  );
}
