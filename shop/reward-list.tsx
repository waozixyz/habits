import { CoinAmount } from "../components/coin-amount";
import { state } from "../state";
import { IconButton } from "../components/icon-button";
import type { RewardRecord } from "../data/records";
import { t } from "../locale";
import { VirtualList } from "ziran/ui/virtual-list";
import { rewards, balance, borrowLimit, canChangeShop } from "./actions";
import { addReward, editReward } from "./state";
import { RewardIcon } from "./icons";

function rewardRow(reward: RewardRecord) {
  return (
    <div className="reward-row">
      <RewardIcon id={() => reward.icon} size={24} />
      <p className="reward-name" title={reward.name}>
        {reward.name}
      </p>
      <IconButton
        id={`edit-reward-${reward.id}`}
        icon={39}
        label={() => t(state.locale.value, "shop_edit_title") + " · " + reward.name}
        onClick={() => editReward(reward.id)}
      />
      <div className="reward-price">
        <CoinAmount amount={() => reward.price} />
        <button
          id={`buy-reward-${reward.id}`}
          className="shop-action reward-buy"
          aria-label={t(state.locale.value, "shop_buy_button")}
          disabled={
            !canChangeShop() || reward.price * 2 > balance() + borrowLimit() * 2
          }
          onClick={() => {
            state.rewardId.value = reward.id;
            state.dialog.value = "buy";
          }}
        >
          <p>{t(state.locale.value, "shop_buy_button")}</p>
        </button>
      </div>
    </div>
  );
}

export function RewardList() {
  return (
    <section>
      <div className="reward-header">
        <h2>{t(state.locale.value, "shop_rewards_title")}</h2>
        <IconButton
          id="open-add-reward"
          icon={90}
          label={() => t(state.locale.value, "shop_add_title")}
          onClick={addReward}
        />
      </div>
      <p className="shop-muted" when={rewards().length === 0}>
        {t(state.locale.value, "shop_empty")}
      </p>
      {
        <VirtualList
          id="reward-rows"
          count={() => rewards().length}
          rowHeight={64}
          rowKey={(index) => rewards()[index].id}
          render={(index) => rewardRow(rewards()[index])}
        />
      }
    </section>
  );
}
