import { CoinAmount } from "../components/coin-amount";
import { state } from "../state";
import { readStatus } from "../data/client";
import { t } from "../locale";
import { VirtualList } from "ziran/ui/virtual-list";
import { rewards, balance, borrowLimit, canChangeShop } from "./actions";
import { editReward } from "./state";
import { RewardIcon } from "./icons";

export function RewardList() {
  return (
    <section>
      <h2>{t(state.locale.value, "shop_rewards_title")}</h2>
      <p className="shop-muted" when={rewards().length === 0}>
        {t(state.locale.value, "shop_empty")}
      </p>
      {
        <VirtualList
          id="reward-rows"
          count={() => rewards().length}
          rowHeight={64}
          render={(index) => (
            <div className="reward-row">
              <button
                id={`edit-reward-${rewards()[index].id}`}
                className="reward-name"
                aria-label={rewards()[index].name}
                title={rewards()[index].name}
                disabled={readStatus.value !== "ok"}
                onClick={() => editReward(rewards()[index].id)}
              >
                <RewardIcon id={() => rewards()[index].icon} size={24} />
                <p>{rewards()[index].name}</p>
              </button>
              <div className="reward-price">
                <CoinAmount amount={() => rewards()[index].price} />
                <button
                  id={`buy-reward-${rewards()[index].id}`}
                  className="shop-action reward-buy"
                  aria-label={t(state.locale.value, "shop_buy_button")}
                  disabled={
                    !canChangeShop() ||
                    rewards()[index].price * 2 > balance() + borrowLimit() * 2
                  }
                  onClick={() => {
                    state.rewardId.value = rewards()[index].id;
                    state.dialog.value = "buy";
                  }}
                >
                  <p>{t(state.locale.value, "shop_buy_button")}</p>
                </button>
              </div>
            </div>
          )}
        />
      }
    </section>
  );
}
