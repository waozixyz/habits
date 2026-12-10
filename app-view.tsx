import { CoinAmount } from "./components/coin-amount";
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
import { t } from "./locale";
import { languageCodes, languageDirections } from "ziran/i18n/languages";
import { balance, claimed, claim, dailyCoins } from "./shop/actions";
import { localDate, now, today } from "ziran/time/time";
import { model, readStatus, writeStatus } from "./data/client";
import { syncStatus } from "./host/client";
import { initialize } from "./setup";
import { ReorderPreview } from "./list/reorder-view";
import { Overview } from "./screens/overview";
import { HabitDetails } from "./screens/habit-details";
import { Editor } from "./screens/editor";
import { EntryDialog } from "./day/entry-dialog";
import { CountDialog } from "./day/count-dialog";
import { Day } from "./screens/day";
import { Shop } from "./screens/shop";
import { PurchaseStatistics } from "./screens/purchase-statistics";
import { openShop } from "./shop/state";
import { Guide } from "./guide/view";
import { restartGuide } from "./guide/state";
import { LanguageSelect } from "./components/language-select";
import { Statistics } from "./screens/statistics";
import { Profile, ProfileNotice } from "./screens/profile";
import { LinkNotice } from "./links/notice";
import { back } from "./navigation/actions";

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

export function App(props: { frame?: () => boolean; children?: unknown }) {
  return (
    <main
      className={appearance.className() + " habits"}
      onFrame={(time) => {
        const themeChanged = appearance.frame(time);
        const dataChanged = props.frame !== undefined && props.frame();
        const initialized = initialize();
        const timeChanged = clockChanged();
        return themeChanged || dataChanged || initialized || timeChanged;
      }}
      id={`screen-${state.screen.value}${state.screen.value === "habit" ? "-" + state.openId.value + "-" + state.habitTab.value : ""}`}
      style={
        appearance.style() +
        (state.screen.value === "editor" ? "padding:0" : "padding:0 16px 16px")
      }
      lang={languageCodes[state.locale.value]}
      dir={languageDirections[state.locale.value]}
      onKeyDown={(event) => (event.key === "Escape" ? back() : false)}
    >
      <div
        className="dowrow"
        when={
          state.screen.value !== "overview" &&
          state.screen.value !== "statistics" &&
          state.screen.value !== "editor" &&
          state.screen.value !== "profile"
        }
      >
        <h1 className="title">{t(state.locale.value, "overview_title")}</h1>
        <div className="sp" />
        <LanguageSelect />
        <CoinAmount className="coins" amount={() => balance() / 2} />
      </div>
      <nav
        className="dowrow"
        when={
          state.screen.value !== "editor" &&
          state.screen.value !== "overview" &&
          state.screen.value !== "statistics" &&
          state.screen.value !== "profile"
        }
      >
        <button
          id="back-overview"
          className="nav"
          when={state.screen.value !== "overview"}
          onClick={() => {
            state.screen.value = "overview";
          }}
        >
          {t(state.locale.value, "overview_title")}
        </button>
        <button
          id="open-shop"
          className="nav"
          when={state.screen.value !== "shop"}
          onClick={openShop}
        >
          {t(state.locale.value, "shop_title")}
        </button>
        <button className="nav" onClick={restartGuide}>
          {t(state.locale.value, "guide_title")}
        </button>
        <button
          className="nav"
          when={state.screen.value !== "shop" && !claimed(today())}
          onClick={claim}
        >
          {t(state.locale.value, "claim_button")} +{dailyCoins()}
        </button>
      </nav>
      <p role="alert" when={readStatus.value !== "ok"}>
        {t(state.locale.value, "records_unavailable")}
      </p>
      <p
        role="alert"
        when={writeStatus.value !== "ok" && writeStatus.value !== "pending"}
      >
        {t(state.locale.value, "results_write_failed")}
      </p>
      <p role="alert" when={syncStatus.value === "failed"}>
        {t(state.locale.value, "sync_unavailable")}
      </p>
      <Overview />
      <HabitDetails />
      <Editor />
      <Day />
      <Shop />
      <PurchaseStatistics />
      <Statistics />
      <Guide />
      <Profile />
      <ReorderPreview />
      <EntryDialog />
      <CountDialog />
      <LinkNotice />
      <ProfileNotice />
      {props.children}
    </main>
  );
}
