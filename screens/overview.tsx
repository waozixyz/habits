import type { Element } from "ziran";
import { syncState, syncStatus } from "../host/client";
import type { DayRecord, HabitRecord, Links, Records } from "../data/records";
import { model } from "../data/client";
import { dayEdit } from "../data/merge";
import { ago, findDay } from "../habit/selectors";
import { links } from "../links/client";
import { ColumnResize, columnResizeVisible } from "../list/resize";
import { state } from "../state";
import { t } from "../locale";
import { Summary } from "../list/summary";
import { HabitRow, HabitBadge } from "../list/habit-row";
import { drag } from "../list/reorder";
import {
  beginTableRender,
  dayTargetSize,
  measureTable,
  initialTableWidth,
  layout,
  tableContentWidth
} from "../list/layout";
import { dayLabel, inactiveCount } from "../list/presentation";
import { CircularProgress } from "ziran/mui/circular-progress";
import { VirtualList } from "ziran/ui/virtual-list";
import {
  activeHabits,
  activeRowHeight,
  inactiveHabits,
  listScrolled,
  listScrollPhase,
  retainedRows,
  retainHabit,
  rowTab
} from "../list/window";
import { filled } from "ziran/text/format";
import { IconButton } from "../components/icon-button";
import { ArchiveIcon } from "../components/archive-icon";
import { closeArchive } from "../navigation/overview";
import { openHistory } from "../history/state";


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
  if (drag.moving.value) {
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
  if (matchingInputs) {
    const days = cached!.model.days;
    if (days === recordsModel.days) {
      return cached;
    }
    const edit = dayEdit(recordsModel.days);
    if (edit !== undefined && edit.before === days && edit.row.habit_id !== habit.id) {
      cached!.model = recordsModel;
      return cached;
    }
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
  // The memo invalidates on identity or index changes. Handlers can keep the
  // row identity without resolving the entire active list on every binding.
  const habit = activeHabits()[index];
  return <HabitRow habit={() => habit} />;
}

// Scroll callbacks own this window. A second viewport measurement would
// invalidate the moving picture and also mount the first screen on every refill.
const activeList = {
  id: "habit-rows",
  count: () => activeHabits().length,
  rowHeight: activeRowHeight,
  rowKey: (index: number) => activeHabits()[index].id,
  mountedRows: () => retainedRows(false, drag.active.value),
  rowMemo: activeRowMemo,
  render: renderActiveHabit
};

const inactiveRowMemo = { item: (index: number) => inactiveHabits()[index] };

function renderInactiveHabit(index: number) {
  return (
    <button
      id={`inactive-${inactiveHabits()[index].id}`}
      className="inactive-row"
      onKeyDown={(event) => rowTab(inactiveHabits()[index], -1, event)}
      onClick={() => {
        retainHabit(inactiveHabits()[index].id);
        openHistory(inactiveHabits()[index].id);
      }}
    >
      <HabitBadge habit={() => inactiveHabits()[index]} size={28} />
      <p>{inactiveHabits()[index].name}</p>
    </button>
  );
}

// Shown after signing in, until the first download has brought the habits.
// Kept between pictures: a new circle would start its turn again each time.
let circle: Element | undefined;
function firstDownload(): Element | undefined {
  if (!syncState.value.pending || model.value.habits.length > 0) {
    circle = undefined;
  } else if (circle === undefined) {
    circle = (
      <div className="habits-loading">
        <CircularProgress id="habits-loading" label={() => t(state.locale.value, "syncing")} />
      </div>
    );
  }
  return circle;
}

const offsets = [0, 1, 2, 3, 4, 5, 6];

// Read widths in a child binding, after the heading and viewport probes mount.
function tableContent() {
  return (
    <div id="habit-table-content" width={tableContentWidth()}>
      <div id="habit-table-header" className="table-header">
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
            <p className={offset === 0 ? "table-today" : ""}
              aria-label={offset === 0 ? t(state.locale.value, "today") : dayLabel(offset)}>{dayLabel(offset)}</p>
          </div>
        ))}
      </div>
      <div
        id="habit-drop-list"
        className="habit-list-scroll"
        onScroll={listScrolled}
        onScrollPhase={listScrollPhase}
      >
        <div id="habit-active-rows">
          {VirtualList(activeList)}
        </div>
        {firstDownload()}
        <p className="empty-habits" when={activeHabits().length === 0 && !syncState.value.pending && syncStatus.value !== "failed"}>
          {t(state.locale.value, "empty_title")}
        </p>
      </div>
    </div>
  );
}

export function Overview() {
  return (
    <section
      className="habits-overview"
      when={state.screen.value === "overview" && beginTableRender()}
    >
      <Summary />
      <div className="table-heading-measurements" aria-hidden={true}>
        <div
          id="habit-heading-width"
          data-ziran-measure="width"
          data-ziran-estimate={dayTargetSize}
          style={`min-width:${dayTargetSize}px;flex-shrink:0`}
        >
          {offsets.map((offset) => <div>{dayLabel(offset)}</div>)}
        </div>
      </div>
      <div className="habit-table">
        <div
          id="habit-table-viewport"
          data-ziran-measure="width"
          data-ziran-estimate={initialTableWidth()}
          height={0}
          aria-hidden={true}
        />
        {measureTable() ? tableContent() : undefined}
      </div>
    </section>
  );
}

export function Archive() {
  return (
    <section id="habit-archive" when={state.screen.value === "archive"}>
      <div className="screen-titlebar">
        <IconButton
          id="archive-back"
          icon={21}
          label={() => t(state.locale.value, "back_button")}
          onClick={closeArchive}
        />
        <h1>{filled(t(state.locale.value, "inactive_section"), inactiveCount())}</h1>
      </div>
      <div className="archive-list">
        <div className="archive-empty" when={inactiveHabits().length === 0}>
          <ArchiveIcon size={48} />
        </div>
        <VirtualList
          id="habit-inactive-rows"
          count={() => inactiveHabits().length}
          rowHeight={52}
          rowKey={(index) => inactiveHabits()[index].id}
          retain={() => retainedRows(true, "")}
          rowMemo={inactiveRowMemo}
          render={renderInactiveHabit}
        />
      </div>
    </section>
  );
}
