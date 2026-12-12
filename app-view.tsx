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
import "ziran/mui/platform.css";
import "./app.css";
import { systemTheme } from "ziran/mui/system";

export const appearance = systemTheme();
import "./history/history.css";
import "./shop/shop.css";
import "./statistics/statistics.css";
import { state } from "./state";
import { selected } from "./habit/selectors";
import { editor } from "./editor/state";
import { refreshShortcuts } from "./links/shortcuts";
import { languageCodes, languageDirections } from "ziran/i18n/languages";
import { localDate, now } from "ziran/time/time";
import { model } from "./data/client";
import { initialize } from "./setup";
import { ReorderPreview } from "./list/reorder-view";
import { dayPress } from "./list/day-press";
import { closeAddMenu } from "./list/add-menu";
import { Overview, Archive } from "./screens/overview";
import { HabitDetails } from "./screens/habit-details";
import { Editor } from "./screens/editor";
import { EntryDialog } from "./day/entry-dialog";
import { CountDialog } from "./day/count-dialog";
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

export function App(props: { frame?: (time: number) => boolean; children?: unknown }) {
  return (
    <main
      className={appearance.className() + " habits"}
      onFrame={(time) => {
        const themeChanged = appearance.frame(time);
        const dataChanged = props.frame !== undefined && props.frame(time);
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
        return (
          shortcutsChanged ||
          themeChanged ||
          dataChanged ||
          initialized ||
          selectionChanged ||
          timeChanged ||
          noticeChanged ||
          menuChanged
        );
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
      <Overview />
      <Archive />
      <HabitDetails />
      <Editor />
      <Day />
      <Shop />
      <PurchaseStatistics />
      <Statistics />
      <Profile />
      <div when={listPositionPending()} onFrame={restoreListPosition} />
      <ReorderPreview />
      <div when={dayPress.active.value !== ""} onFrame={dayPress.frame} />
      <EntryDialog />
      <CountDialog />
      <StatusNotice />
      {props.children}
    </main>
  );
}
