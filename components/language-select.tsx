import { state, storeNumber } from "../state";
import { writeStatus } from "../data/client";
import { t } from "../locale";
import { LanguageMenu } from "../../../../modules/mui/language-menu";

export function LanguageSelect() {
  return (
    <LanguageMenu
      id="choose-language"
      label={() => t(state.locale.value, "language_label")}
      value={() => state.locale.value}
      disabled={() => writeStatus.value === "pending"}
      onChange={(value) => storeNumber(state.locale, "locale", value)}
    />
  );
}
