import { CoinAmount } from "../components/coin-amount";
import { state } from "../state";
import { t } from "../locale";
import { Dialog, DialogActions, DialogBody } from "ziran/ui/dialog";
import { viewport } from "ziran";
import { findReward, balance, borrowLimit, buy, canChangeShop } from "./actions";
import { RewardIcon } from "./icons";
import { substitute } from "./presentation";

export function BuyConfirmation() {
  if (state.screen.value !== "shop" || state.dialog.value !== "buy") {
    return undefined;
  }
  const reward = findReward(state.rewardId.value);
  if (!reward || reward.deleted_at !== 0) {
    return undefined;
  }
  return (
    <Dialog
      id="buy-confirmation"
      scrollable
      open={() => state.dialog.value === "buy" && state.rewardId.value === reward.id}
      label={() => t(state.locale.value, "shop_buy_title")}
      width={() => Math.min(380, viewport().width - 32)}
      onCancel={() => {
        state.dialog.value = "";
      }}
    >
      <h2>{t(state.locale.value, "shop_buy_title")}</h2>
      <DialogBody>
        <div className="shop-controls">
          <RewardIcon id={() => reward.icon} />
          <p>{reward.name}</p>
        </div>
        <CoinAmount amount={() => reward.price} />
        <p className="shop-muted">
          {substitute(
            t(state.locale.value, "shop_buy_left"),
            String(balance() / 2 - reward.price)
          )}
        </p>
      </DialogBody>
      <DialogActions>
        <button
          id="cancel-purchase"
          autoFocus={true}
          className="mui-outlined"
          onClick={() => {
            state.dialog.value = "";
          }}
        >
          {t(state.locale.value, "cancel_button")}
        </button>
        <button
          id="confirm-purchase"
          className="mui-filled"
          disabled={
            !canChangeShop() || reward.price * 2 > balance() + borrowLimit() * 2
          }
          onClick={() => {
            buy(reward.id);
          }}
        >
          {t(state.locale.value, "shop_buy_button")}
        </button>
      </DialogActions>
    </Dialog>
  );
}
