import { signal } from "ziran";
import { state } from "../state";
import { t } from "../locale";
import { rewards,buy,saveReward,deleteReward,borrowLimit,balance } from "../shop/actions";
import { signedInteger } from "../shop/wallet";
import { model,setSetting } from "../data/client";

export function Shop() {
  const name=signal(""),price=signal("5"),editing=signal(""),icon=signal(1);
  const save=()=>{if (saveReward(editing.value,name.value,signedInteger(price.value),icon.value)) {name.value="";editing.value="";price.value="5";}};
  return <section when={state.screen.value==="shop"}>
    {rewards().map(reward=><div className="row" key={reward.id}>
      <button className="name" onClick={()=>{editing.value=reward.id;name.value=reward.name;price.value=String(reward.price);icon.value=reward.icon;}}>{reward.name}</button>
      <p>{reward.price}</p>
      <button className="nav" disabled={reward.price*2>balance()+borrowLimit()*2} onClick={()=>{state.rewardId.value=reward.id;state.dialog.value="buy";}}>{t(state.locale.value,"shop_buy_button")}</button>
      <button className="nav" onClick={()=>{deleteReward(reward.id);}}>{t(state.locale.value,"delete_button")}</button>
    </div>)}
    <div role="dialog" className="guide-card" when={state.dialog.value==="buy"}>
      <p>{t(state.locale.value,"shop_buy_title")}</p>
      <button className="action primary" onClick={()=>{buy(state.rewardId.value);}}>{t(state.locale.value,"shop_buy_button")}</button>
      <button className="nav" onClick={()=>{state.dialog.value="";}}>{t(state.locale.value,"cancel_button")}</button>
    </div>
    <div className="guide-card">
      <p>{t(state.locale.value,"shop_add_title")}</p>
      <input id="new-reward-name" className="field" aria-label={t(state.locale.value,"name_label")} value={name.value} onInput={value=>{name.value=value;}}/>
      <input id="new-reward-price" className="field" type="number" min={1} max={9999} aria-label={t(state.locale.value,"price_label")} value={price.value} onInput={value=>{price.value=value;}}/>
      <button id="add-reward" className="action primary" onClick={save}>{t(state.locale.value,editing.value ? "save_button" : "add_button")}</button>
    </div>
    <div className="row">
      <label htmlFor="borrow-limit">{t(state.locale.value,"shop_borrow_label")}</label>
      <input id="borrow-limit" className="field" type="number" min={0} max={9999} value={borrowLimit()} onInput={value=>{setSetting("habit_shop_borrow_limit",value);}}/>
    </div>
    <h2>{t(state.locale.value,"shop_stats_title")}</h2>
    {model.value.wallet.map(row=><div className="row" key={row.id} when={row.deleted_at===0 && row.kind!==2}>
      <p className="name">{row.name || t(state.locale.value,"shop_daily_title")}</p><p>{row.local_date}</p><p>{row.kind===1 ? "−" : "+"}{row.coins}</p>
    </div>)}
  </section>;
}
