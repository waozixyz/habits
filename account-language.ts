import {
  profileLanguage,
  profileLanguageReady,
  migrateProfileLanguage
} from "waozi/entity/profile";
import { languageCodes, systemLanguage } from "ziran/i18n/languages";
import {
  readStatus,
  recordOwner,
  setting,
  setSetting,
  writeStatus
} from "./data/client";
import { setLocale, state } from "./state";

const migrationKey = "entity_language_migrated";
let markingOwner = -1;

// The original choice remains in its owner-scoped document. Mark it migrated
// only after Entity has durably accepted it or retained an account preference.
function migrateLanguage() {
  const owner = recordOwner.value;
  if (markingOwner === owner && writeStatus.value !== "pending") {
    markingOwner = -1;
  }
  if (
    readStatus.value !== "ok" ||
    setting(migrationKey) === "1" ||
    markingOwner === owner
  ) {
    return;
  }
  const previous = setting("habit_language");
  let code = "";
  for (let i = 0; i < languageCodes.length; i++) {
    if (languageCodes[i] === previous) {
      code = previous;
    }
  }
  const result = migrateProfileLanguage(code);
  if (result !== "ok" && result !== "kept") {
    return;
  }
  markingOwner = owner;
  if (
    !setSetting(migrationKey, "1", () => {
      if (markingOwner === owner) {
        markingOwner = -1;
      }
    })
  ) {
    markingOwner = -1;
  }
}

export function refreshProfileLanguage(): boolean {
  if (!profileLanguageReady()) {
    return false;
  }
  migrateLanguage();
  const previous = state.locale.value;
  const selected = profileLanguage();
  setLocale(selected === "" ? systemLanguage() : selected);
  return previous !== state.locale.value;
}
