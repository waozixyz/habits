import { state } from "../state";
import { t } from "../locale";
import { selected, findHabit, count, countFloor } from "../habit/selectors";
import { stepCount } from "../habit/actions";
import { openEntry } from "../day/entries";
import { EntryList } from "../day/entry-list";
import { dateText } from "ziran/time/time";
import { SessionList } from "../links/session-list";
import { leaveDay } from "../navigation/actions";
import { IconButton } from "../components/icon-button";

export function Day() {
  return (
    <section
      when={state.screen.value === "day" && findHabit(state.openId.value) !== undefined}
    >
      <div className="screen-titlebar">
        <IconButton
          id="day-back"
          icon={21}
          label={() => t(state.locale.value, "back_button")}
          onClick={leaveDay}
        />
        <h1>{selected().name}</h1>
      </div>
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
