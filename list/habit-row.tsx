import type { HabitRecord } from "../data/records";
import { state } from "../state";
import { t } from "../locale";
import { HabitIcon } from "../icons/habit-icon";
import { Icon } from "ziran/icons/icon";
import { count, complete, ago } from "../habit/selectors";
import { secondaryPress, toggleDay } from "../habit/actions";
import { dayTargetSize, layout } from "./layout";
import { habitColor, ink, dayLabel } from "./presentation";
import { drag, beginReorder, reorderKey } from "./reorder";
import { shownIcon } from "../links/rules";
import { hasDay, retainHabit, rowTab } from "./window";
import { dayPress } from "./day-press";

export function HabitBadge(props: { habit: () => HabitRecord; size?: number }) {
  return (
    <div
      className="habit-badge"
      width={props.size ?? 34}
      height={props.size ?? 34}
      padding={Math.floor((props.size ?? 34) * 0.22)}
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
        {offsets.map((offset) => (
          <div
            id={`habit-cell-${props.habit().id}-${offset}`}
            className="day-column"
            width={layout().dayWidth}
            key={`day-${offset}`}
            when={offset < layout().days}
          >
            <button
              id={`habit-day-${props.habit().id}-${offset}`}
              className="day-target"
              when={hasDay(props.habit(), offset)}
              width={layout().dayWidth}
              height={dayTargetSize}
              aria-label={`${props.habit().name}, ${dayLabel(offset)}, ${ago(offset)}`}
              aria-pressed={complete(props.habit().id, ago(offset))}
              onKeyDown={(event) => rowTab(props.habit(), offset, event)}
              onPointerDown={(event) =>
                dayPress.start(props.habit().id, ago(offset), event)
              }
              onPointerMove={dayPress.move}
              onPointerUp={dayPress.release}
              onPointerCancel={dayPress.cancel}
              onClick={(event) => dayPress.click(props.habit().id, ago(offset), event)}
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
              <div
                className="day-dot"
                aria-hidden={true}
                bg={
                  complete(props.habit().id, ago(offset))
                    ? habitColor(props.habit())
                    : ""
                }
                border={
                  complete(props.habit().id, ago(offset))
                    ? `1px solid ${habitColor(props.habit())}`
                    : ""
                }
                color={
                  complete(props.habit().id, ago(offset)) ? ink(props.habit()) : ""
                }
              >
                <p when={props.habit().counter_enabled}>
                  {count(props.habit().id, ago(offset)) || ""}
                </p>
                <Icon
                  id={() =>
                    complete(props.habit().id, ago(offset)) &&
                    !props.habit().counter_enabled
                      ? 6
                      : 0
                  }
                  size={18}
                  color={() => ink(props.habit())}
                />
              </div>
            </button>
          </div>
        ))}
      </div>
    </div>
  );
}
