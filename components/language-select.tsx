import { state, storeNumber } from "../state";
import { languageCodes, languageNames, t } from "../locale";

export function LanguageSelect() {
  return <select id="choose-language" className="nav language-select" aria-label={t(state.locale.value,"language_label")}
    value={state.locale.value} onChange={value=>storeNumber(state.locale,"locale",Number(value))}>
    {languageNames.map((name,index)=><option key={languageCodes[index]} value={index} lang={languageCodes[index]}>{name}</option>)}
  </select>;
}
