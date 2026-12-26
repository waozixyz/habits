import "ziran/mui/palette.css";
import "ziran/mui/foundation.css";
import "ziran/mui/typography.css";
import "ziran/mui/controls.css";
import "ziran/mui/selection.css";
import "ziran/mui/surfaces.css";
import "ziran/mui/navigation.css";
import "ziran/mui/layout.css";
import "ziran/mui/progress.css";
import "ziran/mui/accordion.css";
import "./app.css";
import type { Element } from "ziran";
import { profileTheme, standaloneAccountsDue } from "waozi/entity/profile";

export const appearance = profileTheme();
import "./history/history.css";
import "./shop/shop.css";
import "./statistics/statistics.css";
import { state } from "./state";
import { findHabit, selected } from "./habit/selectors";
import { drag } from "./list/reorder";
import { editor } from "./editor/state";
import { refreshShortcuts } from "./links/shortcuts";
import { languageCodes, languageDirections } from "ziran/i18n/languages";
import { documents } from "ziran/storage/documents";
import { localDate, now } from "ziran/time/time";
import { model, writeStatus } from "./data/client";
import { historyThreshold } from "./data/history";
import { prepareHistory } from "./data/snapshot";
import { initialize } from "./setup";
import { ReorderPreview } from "./list/reorder-view";
import { dayPress } from "./list/day-press";
import { buildRowsAhead, listAtRest, listDeadline } from "./list/window";
import { closeAddMenu } from "./list/add-menu";
import { Overview, Archive } from "./screens/overview";
import { HabitDetails } from "./screens/habit-details";
import { Editor } from "./screens/editor";
import { EntryDialog } from "./day/entry-dialog";
import { CountDialog } from "./day/count-dialog";
import { ReminderPermission } from "./reminder/permission";
import { Day } from "./screens/day";
import { Shop } from "./screens/shop";
import { PurchaseStatistics } from "./screens/purchase-statistics";
import { Statistics } from "./screens/statistics";
import { Profile } from "./screens/profile";
import { StatusNotice } from "./components/status-notice";
import { refreshNotifications } from "./notifications";
import { back } from "./navigation/actions";
import {
  refreshSelection,
  listPositionPending,
  restoreListPosition
} from "./navigation/overview";

// Storage wakes the window when a habit or the account changes. Where it can't, the
// host keeps asking four times a second.
const records = documents("habits");
let quietSince = -1;

function sleep(time: number): { nextFrame: number } | false {
  if (quietSince < 0 || time < quietSince) {
    quietSince = time;
  }
  // Signing in computes a step per frame, so its accounts are due at once.
  const wait = Math.min(1000, standaloneAccountsDue() - Date.now());
  return time - quietSince >= 2000 &&
    wait > 0 &&
    writeStatus.value !== "pending" &&
    records.changes?.() !== undefined
    ? { nextFrame: state.screen.value === "overview" ? listDeadline(time, time + wait) : time + wait }
    : false;
}

let clock = now();
let date = localDate(clock);

function clockChanged(): boolean {
  const current = now();
  if (current === clock) {
    return false;
  }
  const previous = clock;
  clock = current;
  const nextDate = localDate(current);
  if (date !== nextDate) {
    date = nextDate;
    return true;
  }
  if (state.screen.value === "purchase-statistics") {
    // Purchases synced from a device with a faster clock become visible when due.
    const first = Math.min(previous, current);
    const last = Math.max(previous, current);
    const wallet = model.value.wallet;
    for (let i = 0; i < wallet.length; i++) {
      const row = wallet[i];
      if (row.kind === 1 && row.deleted_at === 0 && row.at > first && row.at <= last) {
        return true;
      }
    }
  }
  return false;
}

// Keep the profile's dialog state alive for the duration of one visit.
let profile: Element | undefined;

function profileView() {
  if (state.screen.value !== "profile") {
    profile = undefined;
  } else if (profile === undefined) {
    profile = <Profile />;
  }
  return profile;
}

export function App(props: { frame?: (time: number) => boolean; children?: unknown }) {
  return (
    <main
      className={appearance.className() + " habits"}
      onFrame={(time) => {
        const themeChanged = appearance.frame(time);
        const dataChanged = props.frame !== undefined && props.frame(time);
        const ticked = dayPress.flush();
        const rowsBuilt =
          state.screen.value === "overview" &&
          buildRowsAhead(
            time,
            dayPress.active.value !== "" || drag.active.value !== ""
          );
        const initialized = initialize();
        const selectionChanged = refreshSelection();
        const system = appearance.result.value;
        const screen = state.screen.value;
        const shortcutsChanged = refreshShortcuts(
          system.state === "ready" && system.theme.source === "android",
          screen,
          screen === "editor"
            ? editor.draft.value
            : screen === "habit"
              ? selected()
              : undefined,
          state.dialog.value === "apps"
        );
        const timeChanged = clockChanged();
        const noticeChanged = refreshNotifications();
        const menuChanged = state.screen.value !== "overview" && closeAddMenu();
        if (
          shortcutsChanged ||
          themeChanged ||
          dataChanged ||
          ticked ||
          rowsBuilt ||
          initialized ||
          selectionChanged ||
          timeChanged ||
          noticeChanged ||
          menuChanged
        ) {
          quietSince = -1;
          return true;
        }
        if (
          screen === "overview" &&
          writeStatus.value !== "pending" &&
          listAtRest(time) &&
          model.value.days.length < historyThreshold &&
          prepareHistory(model.value.days)
        ) {
          return false;
        }
        return sleep(time);
      }}
      id={`screen-${state.screen.value}${state.screen.value === "habit" ? "-" + state.openId.value + "-" + state.habitTab.value : ""}`}
      style={
        appearance.style() +
        (state.screen.value === "editor" || state.screen.value === "profile"
          ? "padding:0"
          : "padding:0 16px 16px")
      }
      lang={languageCodes[state.locale.value]}
      dir={languageDirections[state.locale.value]}
      onKeyDown={(event) => (event.key === "Escape" ? back() : false)}
    >
      {state.screen.value === "overview" ? <Overview /> : undefined}
      {state.screen.value === "archive" ? <Archive /> : undefined}
      {state.screen.value === "habit" && findHabit(state.openId.value) ? (
        <HabitDetails />
      ) : undefined}
      {state.screen.value === "editor" ? <Editor /> : undefined}
      {state.screen.value === "day" && findHabit(state.openId.value) ? (
        <Day />
      ) : undefined}
      {state.screen.value === "shop" ? <Shop /> : undefined}
      {state.screen.value === "purchase-statistics" ? (
        <PurchaseStatistics />
      ) : undefined}
      {state.screen.value === "statistics" ? <Statistics /> : undefined}
      {profileView()}
      <div when={listPositionPending()} onFrame={restoreListPosition} />
      {drag.active.value !== "" ? <ReorderPreview /> : undefined}
      <div when={dayPress.active.value !== ""} onFrame={dayPress.frame} />
      {state.dialog.value === "entry" && findHabit(state.openId.value) ? (
        <EntryDialog />
      ) : undefined}
      {state.dialog.value === "count" && findHabit(state.openId.value) ? (
        <CountDialog />
      ) : undefined}
      {state.dialog.value === "reminder" ? <ReminderPermission /> : undefined}
      <StatusNotice />
      {props.children}
    </main>
  );
}
