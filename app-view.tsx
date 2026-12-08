import "../../../modules/mui";
import "./app.css";
import { systemTheme } from "../../../modules/mui/system";

export const appearance = systemTheme();
import "./history/history.css";
import "./shop/shop.css";
import "./statistics/statistics.css";
import { state } from "./state";
import { t } from "./locale";
import { languageCodes, languageDirections } from "../../../modules/i18n/languages";
import { balance, claimed, claim, dailyCoins } from "./shop/actions";
import { today } from "../../../modules/time/time";
import { readStatus, writeStatus } from "./data/client";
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
import { Profile } from "./screens/profile";
import { LinkNotice } from "./links/notice";
import { back } from "./navigation/actions";

export function App(props: { frame?: () => void; children?: unknown }) {
  initialize();
  return (
    <main
      className={appearance.className() + " habits"}
      onFrame={(time) => {
        appearance.frame(time);
        if (props.frame !== undefined) {
          props.frame();
        }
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
          state.screen.value !== "editor"
        }
      >
        <h1 className="title">{t(state.locale.value, "overview_title")}</h1>
        <div className="sp" />
        <LanguageSelect />
        <p className="coins">◎ {balance() / 2}</p>
      </div>
      <nav
        className="dowrow"
        when={
          state.screen.value !== "editor" &&
          state.screen.value !== "overview" &&
          state.screen.value !== "statistics"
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
      <p role="alert" when={writeStatus.value !== "ok"}>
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
      {props.children}
    </main>
  );
}
