import type { HabitRecord } from "../data/records";
import { state } from "../state";
import { t } from "../locale";
import { HabitIcon } from "../icons/habit-icon";
import { Icon } from "ziran/icons/icon";
import { count, complete, ago, total30 } from "../habit/selectors";
import { secondaryPress, toggleDay } from "../habit/actions";
import { openHistory } from "../history/state";
import { editHabit } from "../editor/state";
import { dayTargetSize, layout } from "./layout";
import { habitColor, ink, dayLabel } from "./presentation";
import { openStatistics } from "../statistics/state";
import { drag, beginReorder, reorderKey } from "./reorder";
import { IconButton } from "../components/icon-button";
import { shownIcon } from "../links/rules";
import { guideExpanded } from "../guide/state";
import { hasDay, retainHabit, rowTab } from "./window";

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
  return (
    <div>
      <div id={`habit-table-row-${props.habit().id}`} className="habit-table-row">
        <button
          id={`habit-name-${props.habit().id}`}
          className="habit-name mui-text"
          width={layout().nameWidth}
          aria-label={props.habit().name}
          aria-expanded={guideExpanded(props.habit().id)}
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
          <p>{props.habit().name}</p>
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
              onClick={() => {
                retainHabit(props.habit().id);
                toggleDay(props.habit().id, ago(offset));
              }}
              onContextMenu={(event) => {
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
      <div
        id={`habit-expanded-${props.habit().id}`}
        className="habit-expanded"
        when={guideExpanded(props.habit().id)}
      >
        <h2>{props.habit().name}</h2>
        <p className="habit-description" when={props.habit().description !== ""}>
          {props.habit().description}
        </p>
        <p className="habit-activity">
          {t(state.locale.value, "last_30_days")}: {total30(props.habit().id)}
        </p>
        <div className="detail-actions">
          <IconButton
            id={`habit-history-${props.habit().id}`}
            className="mui-icon-button habit-detail-icon"
            icon={5}
            label={() => t(state.locale.value, "focus_calendar")}
            onClick={() => openHistory(props.habit().id)}
          />
          <IconButton
            id={`habit-edit-${props.habit().id}`}
            className="mui-icon-button habit-detail-icon"
            icon={39}
            label={() => t(state.locale.value, "edit_title")}
            onClick={() => editHabit(props.habit().id)}
          />
          <IconButton
            id={`habit-statistics-${props.habit().id}`}
            className="mui-icon-button habit-detail-icon"
            icon={106}
            label={() => t(state.locale.value, "statistics_title")}
            onClick={() => openStatistics(props.habit().id)}
            onKeyDown={(event) => rowTab(props.habit(), "actions", event)}
          />
        </div>
      </div>
    </div>
  );
}
