import { viewport } from "ziran";
import { state } from "../state";
import { t } from "../locale";
import { selected, findHabit, count, countFloor } from "../habit/selectors";
import { stepCount } from "../habit/actions";
import { dayPress } from "../list/day-press";
import { EntryList } from "../day/entry-list";
import { dateText } from "ziran/time/time";
import { SessionList } from "../links/session-list";
import { leaveDay } from "../navigation/actions";
import { IconButton } from "../components/icon-button";

export function Day() {
  return (
    <section
      className="day-screen"
      when={state.screen.value === "day" && findHabit(state.openId.value) !== undefined}
    >
      <div width={Math.max(0, Math.min(680, viewport().width - 32))}>
        <div className="screen-titlebar day-titlebar">
          <IconButton
            id="day-back"
            icon={21}
            label={() => t(state.locale.value, "back_button")}
            onClick={leaveDay}
          />
          <h1>{selected().name}</h1>
        </div>
        <p className="day-date">{dateText(state.activeDate.value)}</p>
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
            onPointerDown={(event) =>
              dayPress.start(state.openId.value, state.activeDate.value, event)
            }
            onPointerMove={dayPress.move}
            onPointerUp={dayPress.release}
            onPointerCancel={dayPress.cancel}
            onClick={(event) =>
              dayPress.click(state.openId.value, state.activeDate.value, event)
            }
            onContextMenu={() => true}
          >
            +
          </button>
        </div>
      </div>
    </section>
  );
}
