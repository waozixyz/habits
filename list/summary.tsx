import { state } from "../state";
import { t } from "../locale";
import { balance } from "../shop/actions";
import { openShop } from "../shop/state";
import { habits } from "../habit/selectors";
import { editHabit } from "../editor/state";
import { IconButton } from "../components/icon-button";
import { filled,progress } from "./presentation";
import {openStatistics} from "../statistics/state";

export function Summary() {
  return <header className="summary">
    <div className="summary-heading">
      <h1>{t(state.locale.value,"tab_habits")}</h1>
      <div className="sp"/>
      <button id="add-habit" className="new-habit" disabled={habits().length>=32} onClick={()=>editHabit("")}>{t(state.locale.value,"new_button")}</button>
      <IconButton id="choose-language" icon={13} label={()=>t(state.locale.value,"language_label")} onClick={()=>{state.screen.value="language";}}/>
    </div>
    <div className="summary-actions">
      <p className="summary-count">{filled(t(state.locale.value,"done_count_label"),progress().done,progress().due)}</p>
      <div className="sp"/>
      <button id="open-shop" className="shop-balance" aria-label={t(state.locale.value,"shop_button")} onClick={openShop}>◎ {balance()/2}   {t(state.locale.value,"shop_button")}</button>
      <IconButton icon={25} label={()=>t(state.locale.value,"guide_title")} onClick={()=>{state.screen.value="guide";}}/>
      <IconButton id="all-statistics" icon={106} label={()=>t(state.locale.value,"statistics_title")} onClick={()=>openStatistics("")}/>
    </div>
    <div className="progress-track"><div className="progress-fill" style={`width:${progress().due===0 ? 100 : Math.floor(progress().done*100/progress().due)}%`}/></div>
  </header>;
}
