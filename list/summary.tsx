import "./summary.css";
import { AddMenu } from "./add-menu";
import { CoinAmount } from "../components/coin-amount";
import { ShopBagIcon } from "../components/shop-bag-icon";
import { state } from "../state";
import { t } from "../locale";
import { balance } from "../shop/actions";
import { openShop } from "../shop/state";
import { IconButton } from "../components/icon-button";
import { inactiveCount, progressLabel, progressPercent } from "./presentation";
import { openStatistics } from "../statistics/state";
import { ProfileButton } from "../components/profile-button";
import { archive } from "../navigation/overview";
import { ArchiveIcon } from "../components/archive-icon";
import { accountStatus, refreshAccount } from "waozi/entity/profile";
import { readStatus } from "../data/client";
import { filled } from "ziran/text/format";
import { drag } from "./reorder";
import { hosted } from "../host/client";
import { PrintButton } from "waozi/printing/embedded";
import type { PrintSession } from "waozi/printing/embedded";

function openArchive() {
  if (!hosted.value) {
    refreshAccount();
    if (accountStatus.value !== "ok" || readStatus.value !== "ok") {
      return;
    }
  }
  drag.cancel();
  archive("overview");
}

export function Summary(props: { printing?: PrintSession } = {}) {
  return (
    <header className="summary">
      <div className="summary-heading" when={!hosted.value}>
        <h1>{t(state.locale.value, "tab_habits")}</h1>
        <div className="sp" />
        {props.printing ? (
          <PrintButton session={props.printing} configure />
        ) : undefined}
        <ProfileButton />
      </div>
      <div className="summary-actions">
        <AddMenu />
        <div className="summary-progress">
          <p id="habit-progress" className="summary-count">
            {progressLabel()}
          </p>
          <div
            className="progress-track"
            role="progressbar"
            aria-labelledby="habit-progress"
            aria-valuenow={progressPercent()}
          >
            <div className="progress-fill" style={`width:${progressPercent()}%`} />
          </div>
        </div>
        <div className="sp" />
        {hosted.value && props.printing ? (
          <PrintButton session={props.printing} configure />
        ) : undefined}
        <button
          id="open-shop"
          className="mui-tonal summary-shop"
          aria-label={
            t(state.locale.value, "shop_button") + ", " + String(balance() / 2)
          }
          title={t(state.locale.value, "shop_button")}
          onClick={openShop}
        >
          <ShopBagIcon />
          <CoinAmount amount={() => balance() / 2} size={12} />
        </button>
        <button
          id="open-archive"
          className="icon-button"
          aria-label={filled(
            t(state.locale.value, "inactive_section"),
            inactiveCount()
          )}
          title={filled(t(state.locale.value, "inactive_section"), inactiveCount())}
          onClick={openArchive}
        >
          <ArchiveIcon />
        </button>
        <IconButton
          id="all-statistics"
          icon={106}
          label={() => t(state.locale.value, "statistics_title")}
          onClick={() => openStatistics("")}
        />
      </div>
    </header>
  );
}
