import "./summary.css";
import { CoinAmount } from "../components/coin-amount";
import { ShopBagIcon } from "../components/shop-bag-icon";
import { state } from "../state";
import { t } from "../locale";
import { balance } from "../shop/actions";
import { openShop } from "../shop/state";
import { canAddHabit, editHabit } from "../editor/state";
import { IconButton } from "../components/icon-button";
import { progressLabel, progressPercent } from "./presentation";
import { openStatistics } from "../statistics/state";
import { ProfileButton } from "../components/profile-button";
import { viewport } from "ziran";
import { Icon } from "ziran/icons/icon";
import { archive } from "../navigation/overview";
import { ArchiveIcon } from "../components/archive-icon";
import { inactiveCount } from "./presentation";
import { filled } from "ziran/text/format";
import { drag } from "./reorder";
import { hosted } from "../host/client";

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
          aria-label={t(state.locale.value, "new_button")}
          title={t(state.locale.value, "new_button")}
          disabled={!canAddHabit()}
          onClick={() => editHabit("")}
        >
          <Icon id={() => 90} size={24} label={() => ""} />
        </button>
        <ProfileButton />
      </div>
      <div className="summary-actions">
        <p id="habit-progress" className="summary-count">
          {progressLabel()}
        </p>
        <div className="sp" />
        <button
          id="open-shop"
          className="coin-count"
          aria-label={t(state.locale.value, "shop_button")}
          onClick={openShop}
        >
          <CoinAmount amount={() => balance() / 2} size={20} />
          <ShopBagIcon />
        </button>
        <div when={hosted.value}>
          <button
            id="open-archive"
            className="icon-button"
            aria-label={filled(
              t(state.locale.value, "inactive_section"),
              inactiveCount()
            )}
            title={filled(t(state.locale.value, "inactive_section"), inactiveCount())}
            onClick={() => {
              drag.cancel();
              archive();
            }}
          >
            <ArchiveIcon />
          </button>
        </div>
        <IconButton
          id="all-statistics"
          icon={106}
          label={() => t(state.locale.value, "statistics_title")}
          onClick={() => openStatistics("")}
        />
      </div>
      <div className="progress-track">
        <div className="progress-fill" style={`width:${progressPercent()}%`} />
      </div>
    </header>
  );
}
