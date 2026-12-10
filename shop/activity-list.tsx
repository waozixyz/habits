import { CoinAmount } from "../components/coin-amount";
import { state } from "../state";
import { t } from "../locale";
import { model } from "../data/client";
import { today, dateText } from "ziran/time/time";
import { Icon } from "ziran/icons/icon";
import { IconButton } from "../components/icon-button";
import { recentActivity } from "./activity";
import { RewardIcon } from "./icons";
import { activityAmount } from "./presentation";

export function ActivityList() {
  return (
    <section>
      <div className="shop-controls">
        <h2>{t(state.locale.value, "profile_progress_title")}</h2>
        <div className="sp" />
        <IconButton
          id="purchase-statistics"
          icon={106}
          label={() => t(state.locale.value, "shop_stats_title")}
          onClick={() => {
            state.screen.value = "purchase-statistics";
          }}
        />
      </div>
      <div className="mui-list shop-activity-list">
        {recentActivity(model.value).map((row) => (
          <div className="mui-list-item shop-activity" key={row.id}>
            <div className="shop-activity-icon" when={row.icon > 0}>
              <RewardIcon id={() => row.icon} />
            </div>
            <div className="shop-activity-icon" when={row.icon <= 0}>
              <Icon id={() => 6} size={24} color={() => "#00864b"} />
            </div>
            <div className="sp">
              <p>{row.name || t(state.locale.value, "shop_daily_title")}</p>
              <p className="shop-muted">
                {row.date === today()
                  ? t(state.locale.value, "today")
                  : dateText(row.date)}
              </p>
            </div>
            <CoinAmount
              amount={() => activityAmount(row.halves)}
              className={row.halves < 0 ? "spent" : "earned"}
            />
          </div>
        ))}
      </div>
    </section>
  );
}
