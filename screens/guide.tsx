import { signal } from "ziran";
import { state, storeNumber } from "../state";
import { t } from "../locale";

export function Guide() {
  const step = signal(1);
  const finish = () => { storeNumber(state.guideSeen, "guide.seen", 1); step.value = 8; };
  return <section className="guide" aria-labelledby="guide-heading" when={state.screen.value === "guide"}>
    <h1 id="guide-heading" className="title">{t(state.locale.value, "guide_title")}</h1>
    <div className="guide-card" when={step.value <= 7}>
      <p className="guide-progress" aria-live="polite">{t(state.locale.value, "guide_step") + step.value + t(state.locale.value, "guide_step_of")}</p>
      <p>{t(state.locale.value, `guide_s${step.value}`)}</p>
      <div className="guide-actions">
        <button when={step.value > 1} className="guide-button" onClick={() => { step.value--; }}>{t(state.locale.value, "back_button")}</button>
        <button when={step.value < 7} className="guide-button" onClick={() => { step.value++; }}>{t(state.locale.value, "next_button")}</button>
        <button when={step.value === 7} className="guide-button" onClick={finish}>{t(state.locale.value, "done_button")}</button>
      </div>
    </div>
    <div className="guide-card" when={step.value === 8 && state.guideSeen.value === 1}>
      <p aria-live="polite">{t(state.locale.value, "guide_complete")}</p>
      <button className="guide-button" onClick={() => { step.value = 1; }}>{t(state.locale.value, "guide_restart")}</button>
    </div>
  </section>;
}
