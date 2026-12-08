import { state } from "../state";
import { t } from "../locale";
import { shopWidth } from "../shop/state";
import { ShopSummary } from "../shop/summary";
import { RewardList } from "../shop/reward-list";
import { BuyConfirmation } from "../shop/confirmation";
import { RewardForm } from "../shop/form";
import { ActivityList } from "../shop/activity-list";

export function Shop() {
  return (
    <section className="shop-screen" when={state.screen.value === "shop"}>
      <div width={shopWidth()}>
        <h1>{t(state.locale.value, "shop_title")}</h1>
        <p className="shop-muted">{t(state.locale.value, "shop_subtitle")}</p>
        <BuyConfirmation />
        <ShopSummary />
        <RewardList />
        <RewardForm />
        <ActivityList />
      </div>
    </section>
  );
}
