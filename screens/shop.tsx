import { state } from "../state";
import { t } from "../locale";
import { shopWidth } from "../shop/state";
import { ShopSummary } from "../shop/summary";
import { RewardList } from "../shop/reward-list";
import { BuyConfirmation } from "../shop/confirmation";
import { BorrowDialog } from "../shop/borrow";
import { RewardForm } from "../shop/form";
import { ActivityList } from "../shop/activity-list";
import { IconButton } from "../components/icon-button";
import { overview } from "../navigation/overview";

export function Shop() {
  return (
    <section className="shop-screen" when={state.screen.value === "shop"}>
      <div width={shopWidth()}>
        <div className="screen-titlebar">
          <IconButton
            id="shop-back"
            icon={21}
            label={() => t(state.locale.value, "back_button")}
            onClick={overview}
          />
          <h1>{t(state.locale.value, "shop_title")}</h1>
        </div>
        {state.dialog.value === "buy" ? BuyConfirmation() : undefined}
        <BorrowDialog />
        <ShopSummary />
        <RewardList />
        {state.dialog.value === "reward" ? <RewardForm /> : undefined}
        <ActivityList />
      </div>
    </section>
  );
}
