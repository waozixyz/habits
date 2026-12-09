import { state, storeNumber } from "../state";
import { writeStatus } from "../data/client";
import { t } from "../locale";
import {
  languageCodes,
  languageNames,
  languageDirections
} from "../../../../modules/i18n/languages";

export function LanguageSelect() {
  return (
    <select
      id="choose-language"
      className="nav language-select"
      aria-label={t(state.locale.value, "language_label")}
      value={state.locale.value}
      disabled={writeStatus.value === "pending"}
      onChange={(value) => storeNumber(state.locale, "locale", Number(value))}
    >
      {languageNames.map((name, index) => (
        <option
          key={languageCodes[index]}
          value={index}
          lang={languageCodes[index]}
          dir={languageDirections[index]}
        >
          {name}
        </option>
      ))}
    </select>
  );
}
