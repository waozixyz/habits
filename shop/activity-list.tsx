import { CoinAmount } from "../components/coin-amount";
import { state } from "../state";
import { t } from "../locale";
import { model } from "../data/client";
import type { Records } from "../data/records";
import { today, dateText } from "ziran/time/time";
import { Icon } from "ziran/icons/icon";
import { VirtualList } from "ziran/ui/virtual-list";
import { IconButton } from "../components/icon-button";
import { activityPageSize, recentActivity, type Activity } from "./activity";
import { RewardIcon } from "./icons";
import { activityAmount } from "./presentation";
import { activityLimit } from "./state";

let previousRecords: Records | undefined;
let previousLimit = 0;
let rows: Activity[] = [];

function activity(): Activity[] {
  const limit = activityLimit.value;
  const records = model.value;
  if (records !== previousRecords || limit !== previousLimit) {
    rows = recentActivity(records, limit + 1);
    previousRecords = records;
    previousLimit = limit;
  }
  return rows;
}

function activityRow(row: Activity) {
  return (
    <div className="mui-list-item shop-activity" key={row.id}>
      <div className="shop-activity-icon" when={row.icon > 0}>
        <RewardIcon id={() => row.icon} />
      </div>
      <div className="shop-activity-icon" when={row.icon <= 0}>
        <Icon id={() => 6} size={24} color={() => "#00864b"} />
      </div>
      <div className="sp">
        <p className="shop-activity-name">
          {row.name || t(state.locale.value, "shop_daily_title")}
        </p>
        <p className="shop-muted">
          {row.date === today() ? t(state.locale.value, "today") : dateText(row.date)}
        </p>
      </div>
      <CoinAmount
        amount={() => activityAmount(row.halves)}
        className={row.halves < 0 ? "spent" : "earned"}
      />
    </div>
  );
}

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
        <VirtualList
          id="shop-activity-rows"
          count={() => Math.min(activityLimit.value, activity().length)}
          rowHeight={64}
          rowKey={(index) => activity()[index].id}
          render={(index) => activityRow(activity()[index])}
        />
      </div>
      <button
        id="shop-activity-more"
        className="shop-action shop-activity-more"
        when={activity().length > activityLimit.value}
        onClick={() => {
          activityLimit.value += activityPageSize;
        }}
      >
        {t(state.locale.value, "load_more_button")}
      </button>
    </section>
  );
}
