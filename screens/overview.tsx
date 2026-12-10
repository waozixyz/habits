import type { DayRecord, HabitRecord, Links, Records } from "../data/records";
import { model } from "../data/client";
import { expandedHabitId } from "../guide/state";
import { ago, findDay } from "../habit/selectors";
import { links } from "../links/client";
import { ColumnResize, columnResizeVisible } from "../list/resize";
import { state } from "../state";
import { t } from "../locale";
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
import {
  beginTableRender,
  dayHeadingMeasurements,
  layout,
  tableContentWidth
} from "../list/layout";
import { dayLabel, inactiveCount } from "../list/presentation";
import { VirtualList } from "ziran/ui/virtual-list";
import {
  activeHabits,
  inactiveHabits,
  habitRowHeights,
  retainedRows,
  retainHabit,
  rowTab
} from "../list/window";
import { filled } from "ziran/text/format";

interface RowInputs {
  habit: HabitRecord;
  model: Records;
  links: Links;
  locale: number;
  date: number;
  nameWidth: number;
  dayWidth: number;
  columns: number;
  records: (DayRecord | undefined)[];
}

function activeRowInputs(index: number, previous: unknown): RowInputs | undefined {
  const habit = activeHabits()[index];
  if (drag.active.value || habit.id === expandedHabitId()) {
    return undefined;
  }
  const cached = previous as RowInputs | undefined;
  const table = layout();
  const recordsModel = model.value;
  const currentLinks = links.value;
  const locale = state.locale.value;
  const date = ago(0);
  const matchingInputs =
    cached !== undefined &&
    cached.habit === habit &&
    cached.links === currentLinks &&
    cached.locale === locale &&
    cached.date === date &&
    cached.nameWidth === table.nameWidth &&
    cached.dayWidth === table.dayWidth &&
    cached.columns === table.days;
  if (matchingInputs && cached!.model === recordsModel) {
    return cached;
  }

  // A model update can replace another row's data while preserving these days.
  const records: (DayRecord | undefined)[] = [];
  let sameRecords = matchingInputs;
  for (let offset = 0; offset < table.days; offset++) {
    const record = findDay(habit.id, ago(offset));
    records.push(record);
    sameRecords = sameRecords && cached!.records[offset] === record;
  }
  if (sameRecords) {
    cached!.model = recordsModel;
    return cached;
  }
  return {
    habit,
    model: recordsModel,
    links: currentLinks,
    locale,
    date,
    nameWidth: table.nameWidth,
    dayWidth: table.dayWidth,
    columns: table.days,
    records
  };
}

const activeRowMemo = {
  item: (index: number) => activeHabits()[index],
  snapshot: activeRowInputs
};

function renderActiveHabit(index: number) {
  return (
    <div
      id={`habit-row-${activeHabits()[index].id}`}
      className={`habit-item ${drag.moving.value && dropId.value === activeHabits()[index].id ? "habit-drop-target" : ""}`}
    >
      <HabitRow habit={() => activeHabits()[index]} />
    </div>
  );
}

const inactiveRowMemo = { item: (index: number) => inactiveHabits()[index] };

function renderInactiveHabit(index: number) {
  return (
    <button
      id={`inactive-${inactiveHabits()[index].id}`}
      className="inactive-row"
      onPointerDown={(event) => beginReorder(inactiveHabits()[index].id, event)}
      onPointerMove={drag.move}
      onPointerUp={drag.release}
      onPointerCancel={drag.cancel}
      onKeyDown={(event) =>
        reorderKey(inactiveHabits()[index].id, event) ||
        rowTab(inactiveHabits()[index], -1, event)
      }
      onClick={(event) => {
        retainHabit(inactiveHabits()[index].id);
        drag.click(inactiveHabits()[index].id, event);
      }}
    >
      <HabitBadge habit={() => inactiveHabits()[index]} size={28} />
      <p>{inactiveHabits()[index].name}</p>
    </button>
  );
}

export function Overview() {
  const offsets = [0, 1, 2, 3, 4, 5, 6];
  return (
    <section when={state.screen.value === "overview" && beginTableRender()}>
      <Summary />
      <div className="table-heading-measurements">{dayHeadingMeasurements}</div>
      <div
        id="habit-drop-list"
        className={`habit-table ${drag.moving.value && dropAtEnd.value ? "habit-drop-target" : ""}`}
      >
        <div id="habit-table-viewport" height={0} aria-hidden={true} />
        <div id="habit-table-content" width={tableContentWidth()}>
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
          <VirtualList
            id="habit-active-rows"
            count={() => activeHabits().length}
            rowHeight={habitRowHeights}
            rowKey={(index) => activeHabits()[index].id}
            retain={() => retainedRows(false, drag.active.value)}
            rowMemo={activeRowMemo}
            render={renderActiveHabit}
          />
          <p className="empty-habits" when={activeHabits().length === 0}>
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
          <VirtualList
            id="habit-inactive-rows"
            count={() => inactiveHabits().length}
            rowHeight={52}
            rowKey={(index) => inactiveHabits()[index].id}
            retain={() => retainedRows(true, drag.active.value)}
            rowMemo={inactiveRowMemo}
            render={renderInactiveHabit}
          />
        </section>
      </div>
    </section>
  );
}
