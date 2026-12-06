import { state, storeNumber } from "../state";
import { languageCodes, languageNames, t } from "../locale";

export function Language() {
  return <section when={state.screen.value === "language"} aria-labelledby="language-heading">
    <h1 id="language-heading" className="title">{t(state.locale.value, "language_label")}</h1>
    {languageNames.map((name, index) => <div className="language-row">
      <button id={`language-${languageCodes[index]}`} className="nav" lang={languageCodes[index]} aria-pressed={state.locale.value === index} onClick={() => {
        storeNumber(state.locale, "locale", index);
        state.screen.value = "overview";
      }}>{name}</button>
    </div>)}
  </section>;
}
