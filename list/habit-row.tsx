import type { HabitRecord } from "../data/records";
import { HabitIcon } from "../icons/habit-icon";
import { icon } from "ziran/icons/catalog";
import { count, complete, ago } from "../habit/selectors";
import { secondaryPress, toggleDay } from "../habit/actions";
import { dayTargetSize, layout } from "./layout";
import { habitColor, ink, dayLabel } from "./presentation";
import { drag, beginReorder, reorderKey } from "./reorder";
import { shownIcon } from "../links/rules";
import { hasDay, retainHabit, rowTab } from "./window";
import { dayPress } from "./day-press";

// Every completed day uses the same atlas crop. Resolve it once for the table.
const checkmark = icon(6)!;

export function HabitBadge(props: { habit: () => HabitRecord; size?: number }) {
  return (
    <div
      className="habit-badge"
      width={props.size ?? 34}
      height={props.size ?? 34}
      bg={habitColor(props.habit())}
    >
      <HabitIcon
        id={() => shownIcon(props.habit().icon, props.habit().sync_activity)}
        name={() => props.habit().name}
        size={(props.size ?? 34) - 2 * Math.floor((props.size ?? 34) * 0.22)}
        color={() => ink(props.habit())}
      />
    </div>
  );
}

export function HabitRow(props: { habit: () => HabitRecord }) {
  const offsets = [0, 1, 2, 3, 4, 5, 6];
  const iconOnly = layout().nameWidth <= 112;
  return (
    <div>
      <div id={`habit-table-row-${props.habit().id}`} className="habit-table-row">
        <button
          id={`habit-name-${props.habit().id}`}
          className={
            iconOnly ? "habit-name mui-text habit-name-icon" : "habit-name mui-text"
          }
          width={layout().nameWidth}
          aria-label={props.habit().name}
          title={props.habit().name}
          aria-keyshortcuts="Alt+ArrowUp Alt+ArrowDown"
          onPointerDown={(event) => beginReorder(props.habit().id, event)}
          pointerYields={drag.yields}
          onPointerMove={drag.move}
          onPointerUp={drag.release}
          onPointerCancel={drag.cancel}
          onKeyDown={(event) =>
            reorderKey(props.habit().id, event) || rowTab(props.habit(), -1, event)
          }
          onClick={(event) => drag.click(props.habit().id, event)}
        >
          <HabitBadge habit={props.habit} size={34} />
          <p when={!iconOnly}>{props.habit().name}</p>
        </button>
        {offsets.map((offset) => {
          const table = layout();
          if (offset >= table.days) {
            return null;
          }
          const habit = props.habit();
          const date = ago(offset);
          const visible = hasDay(habit, offset);
          const checked = visible && complete(habit.id, date);
          const color = checked ? habitColor(habit) : "";
          return (
            <div
              id={`habit-cell-${habit.id}-${offset}`}
              className="day-column"
              width={table.dayWidth}
              key={`day-${offset}`}
            >
              <button
                id={`habit-day-${habit.id}-${offset}`}
                className="day-target"
                when={visible}
                width={table.dayWidth}
                height={dayTargetSize}
                aria-label={`${habit.name}, ${dayLabel(offset)}, ${date}`}
                aria-pressed={checked}
                onKeyDown={(event) => rowTab(props.habit(), offset, event)}
                onPointerDown={(event) =>
                  dayPress.start(props.habit().id, ago(offset), event)
                }
                pointerYields={true}
                onPointerMove={dayPress.move}
                onPointerUp={dayPress.release}
                onPointerCancel={dayPress.cancel}
                onClick={(event) =>
                  dayPress.click(props.habit().id, ago(offset), event)
                }
                onContextMenu={(event) => {
                  if (
                    props.habit().counter_enabled &&
                    (dayPress.active.value !== "" || event.pointerType === "touch")
                  ) {
                    return true;
                  }
                  if (!props.habit().counter_enabled || !secondaryPress(event)) {
                    return false;
                  }
                  retainHabit(props.habit().id);
                  toggleDay(props.habit().id, ago(offset), true);
                  return true;
                }}
              >
                <div className="day-focus">
                  <div
                    className="day-dot"
                    aria-hidden={true}
                    bg={color}
                    border={checked ? `1px solid ${color}` : ""}
                    color={checked ? ink(habit) : ""}
                  >
                    {habit.counter_enabled ? (
                      <p>{count(habit.id, date) || ""}</p>
                    ) : checked ? (
                      <img
                        src={checkmark.image}
                        srcX={checkmark.x}
                        srcY={checkmark.y}
                        srcWidth={checkmark.width}
                        srcHeight={checkmark.height}
                        width={18}
                        height={18}
                        imageColor={ink(habit)}
                        alt={checkmark.name}
                      />
                    ) : null}
                  </div>
                </div>
              </button>
            </div>
          );
        })}
      </div>
    </div>
  );
}
