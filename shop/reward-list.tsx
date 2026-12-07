import { state } from "../state";
import { t } from "../locale";
import { VirtualList } from "../../../modules/ui/virtual-list";
import { rewards,findReward,balance,borrowLimit,buy } from "./actions";
import { editReward,shopWidth } from "./state";
import { RewardIcon } from "./icons";
import { substitute } from "./presentation";

function selected() {return findReward(state.rewardId.value);}
export function RewardList() {
  return <section>
    <h2>{t(state.locale.value,"shop_rewards_title")}</h2>
    <p className="shop-muted" when={rewards().length===0}>{t(state.locale.value,"shop_empty")}</p>
    {<VirtualList id="reward-rows" count={()=>rewards().length} rowHeight={shopWidth()<380 ? 122 : 84} render={index=>
      <div className={shopWidth()<380 ? "shop-card reward-row stacked" : "shop-card reward-row"}>
        <button id={`edit-reward-${rewards()[index].id}`} className="reward-name" onClick={()=>editReward(rewards()[index].id)}>
          <RewardIcon id={()=>rewards()[index].icon}/><p>{rewards()[index].name}</p>
        </button>
        <div className="reward-price"><p>◎ {rewards()[index].price}</p>
          <button id={`buy-reward-${rewards()[index].id}`} className="shop-action" disabled={rewards()[index].price*2>balance()+borrowLimit()*2}
            onClick={()=>{state.rewardId.value=rewards()[index].id;state.dialog.value="buy";}}>{t(state.locale.value,"shop_buy_button")}</button>
        </div>
      </div>}/>}
  </section>;
}
export function BuyConfirmation() {
  return <section id="buy-confirmation" role="dialog" className="shop-card" aria-label={t(state.locale.value,"shop_buy_title")}
    when={state.dialog.value==="buy" && selected()!==undefined}>
    <h2>{t(state.locale.value,"shop_buy_title")}</h2>
    <div className="shop-controls"><RewardIcon id={()=>selected()!.icon}/><p>{selected()!.name}</p><p>◎ {selected()!.price}</p></div>
    <p>{substitute(t(state.locale.value,"shop_buy_left"),String(balance()/2-selected()!.price))}</p>
    <div className="shop-controls">
      <button id="cancel-purchase" className="shop-action" onClick={()=>{state.dialog.value="";}}>{t(state.locale.value,"cancel_button")}</button>
      <button id="confirm-purchase" className="shop-primary" disabled={selected()!.price*2>balance()+borrowLimit()*2}
        onClick={()=>{buy(state.rewardId.value);}}>{t(state.locale.value,"shop_buy_button")}</button>
    </div>
  </section>;
}
