import { createI18n } from "../../modules/i18n/i18n";
import en from "./i18n/en.txt";
import de from "./i18n/de.txt";
import es from "./i18n/es.txt";
import cs from "./i18n/cs.txt";
import fr from "./i18n/fr.txt";
import pt from "./i18n/pt.txt";
import ru from "./i18n/ru.txt";
import ja from "./i18n/ja.txt";
import ko from "./i18n/ko.txt";
import zh from "./i18n/zh.txt";

export const languageNames = ["English", "Deutsch", "Español", "Čeština", "Français", "Português", "Русский", "日本語", "한국어", "中文"];
export const languageCodes = ["en", "de", "es", "cs", "fr", "pt", "ru", "ja", "ko", "zh"];
export const t = createI18n([en, de, es, cs, fr, pt, ru, ja, ko, zh]);
