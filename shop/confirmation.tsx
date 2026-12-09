import { CoinAmount } from "../components/coin-amount";
import { state } from "../state";
import { writeStatus } from "../data/client";
import { t } from "../locale";
import { Dialog } from "../../../../modules/ui/dialog";
import { viewport } from "ziran/ui";
import { findReward, balance, borrowLimit, buy } from "./actions";
import { RewardIcon } from "./icons";
import { substitute } from "./presentation";

function selected() {
  return findReward(state.rewardId.value);
}

export function BuyConfirmation() {
  return (
    <Dialog
      id="buy-confirmation"
      open={() =>
        state.screen.value === "shop" &&
        state.dialog.value === "buy" &&
        selected() !== undefined &&
        selected()!.deleted_at === 0
      }
      label={() => t(state.locale.value, "shop_buy_title")}
      width={() => Math.min(380, viewport().width - 32)}
      onCancel={() => {
        state.dialog.value = "";
      }}
    >
      <h2>{t(state.locale.value, "shop_buy_title")}</h2>
      <div className="shop-controls">
        <RewardIcon id={() => selected()!.icon} />
        <p>{selected()!.name}</p>
      </div>
      <CoinAmount amount={() => selected()!.price} />
      <p className="shop-muted">
        {substitute(
          t(state.locale.value, "shop_buy_left"),
          String(balance() / 2 - selected()!.price)
        )}
      </p>
      <div className="shop-controls purchase-actions">
        <button
          id="cancel-purchase"
          autoFocus={true}
          className="shop-action"
          onClick={() => {
            state.dialog.value = "";
          }}
        >
          {t(state.locale.value, "cancel_button")}
        </button>
        <button
          id="confirm-purchase"
          className="shop-primary"
          disabled={
            writeStatus.value === "pending" ||
            selected()!.price * 2 > balance() + borrowLimit() * 2
          }
          onClick={() => {
            buy(state.rewardId.value);
          }}
        >
          {t(state.locale.value, "shop_buy_button")}
        </button>
      </div>
    </Dialog>
  );
}
