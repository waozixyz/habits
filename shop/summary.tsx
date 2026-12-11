import { Coin } from "ziran/icons/coin";
import { state } from "../state";
import { t } from "../locale";
import { today } from "ziran/time/time";
import { balance, claimed, claim, dailyCoins, canChangeShop } from "./actions";
import { BorrowButton } from "./borrow";
import { substitute } from "./presentation";

export function ShopSummary() {
  return (
    <div>
      <div className="shop-card shop-balance-card">
        <Coin size={48} className="coin-symbol" />
        <div className="shop-balance-text">
          <p className="shop-balance-number">{balance() / 2}</p>
        </div>
        <BorrowButton />
        <button
          id="shop-daily-claim"
          className="shop-primary"
          when={!claimed(today())}
          disabled={!canChangeShop()}
          onClick={claim}
        >
          {substitute(t(state.locale.value, "shop_daily_claim"), String(dailyCoins()))}
        </button>
      </div>
    </div>
  );
}
