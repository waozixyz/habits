import { signal } from "ziran";
import { state, storeNumber, storeString } from "../state";
import { t } from "../locale";
import { unsignedInteger } from "../../../modules/records/records";

export function Shop() {
  const name = signal(""), price = signal("");
  const buy = (index: number) => {
    const cost = unsignedInteger(state.rewardPrices[index]);
    if (cost < 0 || state.coins.value < cost * 2) return;
    storeNumber(state.coins, "coins", state.coins.value - cost * 2);
    for (let i = index; i < state.rewardCount.value - 1; i++) {
      storeString(state.rewardNames, "r.name", i, state.rewardNames[i + 1]);
      storeString(state.rewardPrices, "r.price", i, state.rewardPrices[i + 1]);
    }
    storeNumber(state.rewardCount, "r.count", state.rewardCount.value - 1);
  };
  const addReward = () => {
    if (!name.value.length || unsignedInteger(price.value) < 0 || state.rewardCount.value >= 24) return;
    const index = state.rewardCount.value;
    storeString(state.rewardNames, "r.name", index, name.value);
    storeString(state.rewardPrices, "r.price", index, price.value);
    storeNumber(state.rewardCount, "r.count", index + 1);
    name.value = ""; price.value = "";
  };
  return <section when={state.screen.value === "shop"}>
    {state.rewardNames.map((_, index) => <div className="row" when={index < state.rewardCount.value}>
      <p className="name">{state.rewardNames[index]}</p><p className="dow">{state.rewardPrices[index]}</p>
      <button className="cell off" onClick={() => buy(index)}>✓</button>
    </div>)}
    <div className="guide-card">
      <p className="guide-progress">{t(state.locale.value, "rewards_title")}</p>
      <div className="row">
        <input id="new-reward-name" className="field" aria-label={t(state.locale.value, "name_label")} value={name.value} onInput={value => { name.value = value; }} />
        <input id="new-reward-price" className="field" aria-label={t(state.locale.value, "price_label")} value={price.value} onInput={value => { price.value = value; }} />
        <button id="add-reward" className="action primary" onClick={addReward}>{t(state.locale.value, "add_button")}</button>
      </div>
    </div>
  </section>;
}
