import { today } from "ziran";
import { state } from "./state";
import { languageCodes, languageNames, t } from "./locale";
import { claim } from "./habit/actions";
import { Overview } from "./screens/overview";
import { HabitDetails } from "./screens/habit-details";
import { Shop } from "./screens/shop";
import { Guide } from "./screens/guide";
import { Language } from "./screens/language";

export function App() {
  return <main padding={10} lang={languageCodes[state.locale.value]}>
    <div className="dowrow">
      <h1 className="title" when={state.screen.value === "overview"}>{t(state.locale.value, "overview_title")}</h1>
      <h1 className="title" when={state.screen.value === "habit"}>{state.names[state.openIndex.value]}</h1>
      <h1 className="title" when={state.screen.value === "shop"}>{t(state.locale.value, "shop_title")}</h1>
      <div className="sp" />
      <button id="choose-language" className="nav" aria-label={t(state.locale.value, "language_label")} onClick={() => { state.screen.value = "language"; }}>{languageNames[state.locale.value]}</button>
      <p className="coins">◎ {state.coins.value / 2}</p>
    </div>
    <nav className="dowrow">
      <button className="nav" when={state.screen.value !== "overview"} onClick={() => { state.screen.value = "overview"; }}>{t(state.locale.value, "overview_title")}</button>
      <button className="nav" when={state.screen.value !== "shop"} onClick={() => { state.screen.value = "shop"; }}>{t(state.locale.value, "shop_title")}</button>
      <button className="nav" when={state.screen.value !== "guide"} onClick={() => { state.screen.value = "guide"; }}>{t(state.locale.value, "guide_title")}</button>
      <div className="sp" />
      <p className="coins" when={state.claimed.value === today()}>{t(state.locale.value, "claimed_label")} +3</p>
      <button className="nav" when={state.claimed.value !== today() && state.screen.value === "overview"} onClick={claim}>{t(state.locale.value, "claim_button")} +3</button>
    </nav>
    <Overview />
    <HabitDetails />
    <Shop />
    <Guide />
    <Language />
  </main>;
}
