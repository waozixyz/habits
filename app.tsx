import { state } from "./state";
import { languageCodes,languageNames,t } from "./locale";
import { balance,claimed,claim,dailyCoins } from "./shop/actions";
import { today } from "../../modules/time/time";
import { readStatus,writeStatus } from "./data/client";
import { initialize } from "./setup";
import { Overview } from "./screens/overview";
import { HabitDetails } from "./screens/habit-details";
import { Editor } from "./screens/editor";
import { Day } from "./screens/day";
import { Shop } from "./screens/shop";
import { PurchaseStatistics } from "./screens/purchase-statistics";
import { openShop } from "./shop/state";
import { Guide } from "./screens/guide";
import { Language } from "./screens/language";
import { Statistics } from "./screens/statistics";
import {Profile} from "./screens/profile";

export function App() {
  initialize();
  return <main className="mui habits" id={`screen-${state.screen.value}${state.screen.value==="habit" ? "-"+state.openId.value+"-"+state.habitTab.value : ""}`} style="padding:0 16px 16px" lang={languageCodes[state.locale.value]}>
    <div className="dowrow" when={state.screen.value!=="overview" && state.screen.value!=="statistics"}>
      <h1 className="title">{t(state.locale.value,"overview_title")}</h1>
      <div className="sp"/>
      <button id="choose-language" className="nav" aria-label={t(state.locale.value,"language_label")} onClick={()=>{state.screen.value="language";}}>{languageNames[state.locale.value]}</button>
      <p className="coins">◎ {balance()/2}</p>
    </div>
    <nav className="dowrow" when={state.screen.value!=="editor" && state.screen.value!=="overview" && state.screen.value!=="statistics"}>
      <button id="back-overview" className="nav" when={state.screen.value!=="overview"} onClick={()=>{state.screen.value="overview";}}>{t(state.locale.value,"overview_title")}</button>
      <button id="open-shop" className="nav" when={state.screen.value!=="shop"} onClick={openShop}>{t(state.locale.value,"shop_title")}</button>
      <button className="nav" when={state.screen.value!=="guide"} onClick={()=>{state.screen.value="guide";}}>{t(state.locale.value,"guide_title")}</button>
      <button className="nav" when={state.screen.value!=="shop" && !claimed(today())} onClick={claim}>{t(state.locale.value,"claim_button")} +{dailyCoins()}</button>
    </nav>
    <p role="alert" when={readStatus.value!=="ok"}>{t(state.locale.value,"start_failed")}</p>
    <p role="alert" when={writeStatus.value!=="ok"}>{t(state.locale.value,"results_write_failed")}</p>
    <Overview/><HabitDetails/><Editor/><Day/><Shop/><PurchaseStatistics/><Statistics/><Guide/><Language/><Profile/>
  </main>;
}
