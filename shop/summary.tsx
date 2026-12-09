import { Coin } from "../../../../modules/icons/coin";
import { state } from "../state";
import { writeStatus } from "../data/client";
import { t } from "../locale";
import { today } from "../../../../modules/time/time";
import { balance, borrowLimit, claimed, claim, dailyCoins } from "./actions";
import { stepBorrow, changeBorrow } from "./state";
import { substitute } from "./presentation";

export function ShopSummary() {
  return (
    <div>
      <div className="shop-card shop-balance-card">
        <Coin size={48} className="coin-symbol" />
        <div>
          <p className="shop-balance-number">{balance() / 2}</p>
          <p className="shop-muted">{t(state.locale.value, "shop_balance_label")}</p>
        </div>
      </div>
      <button
        id="shop-daily-claim"
        className="shop-primary"
        when={!claimed(today())}
        disabled={writeStatus.value === "pending"}
        onClick={claim}
      >
        {substitute(t(state.locale.value, "shop_daily_claim"), String(dailyCoins()))}
      </button>
      <p className="shop-muted" when={claimed(today())}>
        {t(state.locale.value, "shop_daily_claimed")}
      </p>
      <div className="shop-card">
        <label className="shop-label" htmlFor="borrow-limit">
          {t(state.locale.value, "shop_borrow_label")}
        </label>
        <div className="shop-controls">
          <button
            id="borrow-less"
            className="shop-step"
            disabled={writeStatus.value === "pending" || borrowLimit() <= 0}
            onClick={() => stepBorrow(-1)}
          >
            −
          </button>
          <input
            id="borrow-limit"
            className="field shop-number"
            type="number"
            min={0}
            max={9999}
            disabled={writeStatus.value === "pending"}
            value={borrowLimit()}
            onInput={changeBorrow}
          />
          <button
            id="borrow-more"
            className="shop-step"
            disabled={writeStatus.value === "pending" || borrowLimit() >= 9999}
            onClick={() => stepBorrow(1)}
          >
            +
          </button>
          <Coin size={18} className="coin-symbol" />
        </div>
      </div>
    </div>
  );
}
