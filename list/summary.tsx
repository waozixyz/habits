import { CoinAmount } from "../components/coin-amount";
import { state } from "../state";
import { t } from "../locale";
import { balance } from "../shop/actions";
import { openShop } from "../shop/state";
import { habits } from "../habit/selectors";
import { editHabit } from "../editor/state";
import { IconButton } from "../components/icon-button";
import { progress } from "./presentation";
import { filled } from "../../../../modules/text/format";
import { openStatistics } from "../statistics/state";
import { LanguageSelect } from "../components/language-select";
import { ProfileButton } from "../components/profile-button";
import { viewport } from "ziran/ui";
import { restartGuide } from "../guide/state";

export function Summary() {
  return (
    <header className="summary">
      <h1 className="summary-title" when={viewport().width < 480}>
        {t(state.locale.value, "tab_habits")}
      </h1>
      <div className="summary-heading" style={viewport().width < 480 ? "gap:8px" : ""}>
        <h1 when={viewport().width >= 480}>{t(state.locale.value, "tab_habits")}</h1>
        <div className="sp" />
        <button
          id="add-habit"
          className="new-habit mui-filled"
          style={viewport().width < 480 ? "width:44px;padding:0" : ""}
          aria-label={t(state.locale.value, "new_button")}
          title={t(state.locale.value, "new_button")}
          disabled={habits().length >= 32}
          onClick={() => editHabit("")}
        >
          {viewport().width < 480 ? "+" : t(state.locale.value, "new_button")}
        </button>
        <LanguageSelect />
        <ProfileButton />
      </div>
      <div className="summary-actions">
        <p id="habit-progress" className="summary-count">
          {filled(
            t(state.locale.value, "done_count_label"),
            progress().done,
            progress().due
          )}
        </p>
        <div className="sp" />
        <button
          id="open-shop"
          className="shop-balance"
          aria-label={t(state.locale.value, "shop_button")}
          onClick={openShop}
        >
          <CoinAmount amount={() => balance() / 2} />
          <span when={viewport().width >= 360}>
            {" "}
            {t(state.locale.value, "shop_button")}
          </span>
        </button>
        <IconButton
          id="restart-guide"
          icon={25}
          label={() => t(state.locale.value, "guide_title")}
          onClick={restartGuide}
        />
        <IconButton
          id="all-statistics"
          icon={106}
          label={() => t(state.locale.value, "statistics_title")}
          onClick={() => openStatistics("")}
        />
      </div>
      <div className="progress-track">
        <div
          className="progress-fill"
          style={`width:${progress().due === 0 ? 100 : Math.floor((progress().done * 100) / progress().due)}%`}
        />
      </div>
    </header>
  );
}
