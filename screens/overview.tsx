import { ColumnResize, columnResizeVisible } from "../list/resize";
import { state } from "../state";
import { t } from "../locale";
import { habits } from "../habit/selectors";
import { Summary } from "../list/summary";
import { HabitRow, HabitBadge } from "../list/habit-row";
import {
  drag,
  beginReorder,
  reorderKey,
  dropId,
  dropAtEnd,
  dropInactive
} from "../list/reorder";
import { dayHeadingMeasurements, layout } from "../list/layout";
import { dayLabel, inactiveCount } from "../list/presentation";
import { filled } from "../../../../modules/text/format";

export function Overview() {
  const offsets = [0, 1, 2, 3, 4, 5, 6];
  return (
    <section when={state.screen.value === "overview"}>
      <Summary />
      <div className="table-heading-measurements">{dayHeadingMeasurements}</div>
      <div
        id="habit-drop-list"
        className={`habit-table ${drag.moving.value && dropAtEnd.value ? "habit-drop-target" : ""}`}
      >
        <div id="habit-table-content">
          <div className="table-header">
            <div
              width={Math.max(0, layout().nameWidth - (columnResizeVisible() ? 16 : 0))}
              style="flex-shrink:0"
            />
            <ColumnResize />
            {offsets.map((offset) => (
              <div
                className="table-day"
                width={layout().dayWidth}
                key={`heading-${offset}`}
                when={offset < layout().days}
              >
                <p>{dayLabel(offset)}</p>
              </div>
            ))}
          </div>
          {habits().map((habit) => (
            <div
              id={`habit-row-${habit.id}`}
              className={`habit-item ${drag.moving.value && dropId.value === habit.id ? "habit-drop-target" : ""}`}
              key={habit.id}
              when={!habit.deactivated}
            >
              <HabitRow habit={() => habit} />
            </div>
          ))}
          <p className="empty-habits" when={habits().length === inactiveCount()}>
            {t(state.locale.value, "empty_title")}
          </p>
        </div>
      </div>
      <div
        id="habit-drop-inactive"
        className={drag.moving.value && dropInactive.value ? "habit-drop-target" : ""}
        when={inactiveCount() > 0 || drag.moving.value}
      >
        <button
          id="inactive-heading"
          className="inactive-heading"
          when={inactiveCount() > 0 || drag.moving.value}
          aria-expanded={state.showInactive.value || drag.moving.value}
          onClick={() => {
            state.showInactive.value = !state.showInactive.value;
          }}
        >
          {state.showInactive.value || drag.moving.value ? "⌄" : "›"}{" "}
          {filled(t(state.locale.value, "inactive_section"), inactiveCount())}
        </button>
        <section
          className="inactive-habits"
          when={
            (state.showInactive.value || drag.moving.value) &&
            (inactiveCount() > 0 || drag.moving.value)
          }
        >
          <p className="inactive-hint">{t(state.locale.value, "deactivated_hint")}</p>
          {habits().map((habit) => (
            <button
              id={`inactive-${habit.id}`}
              className="inactive-row"
              key={`paused-${habit.id}`}
              when={habit.deactivated}
              onPointerDown={(event) => beginReorder(habit.id, event)}
              onPointerMove={drag.move}
              onPointerUp={drag.release}
              onPointerCancel={drag.cancel}
              onKeyDown={(event) => reorderKey(habit.id, event)}
              onClick={(event) => drag.click(habit.id, event)}
            >
              <HabitBadge habit={() => habit} size={28} />
              <p>{habit.name}</p>
            </button>
          ))}
        </section>
      </div>
    </section>
  );
}
