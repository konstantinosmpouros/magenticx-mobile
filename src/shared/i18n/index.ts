/**
 * The interface language: the phone's, when the app has it, else English.
 *
 * The app has its own words because it has its own screens. Every string a
 * person reads comes from `locales/<language>.json`, with the same keys in each.
 */
import { getLocales } from "expo-localization";
import i18n, { changeLanguage } from "i18next";
import { initReactI18next } from "react-i18next";

import coreDe from "./locales/core.de.json";
import coreEl from "./locales/core.el.json";
import coreEn from "./locales/core.en.json";
import coreEs from "./locales/core.es.json";
import coreFr from "./locales/core.fr.json";
import coreIt from "./locales/core.it.json";
import corePt from "./locales/core.pt.json";
import de from "./locales/de.json";
import el from "./locales/el.json";
import en from "./locales/en.json";
import es from "./locales/es.json";
import fr from "./locales/fr.json";
import it from "./locales/it.json";
import pt from "./locales/pt.json";

export const FALLBACK_LANGUAGE = "en";
export const catalogues = { en, el, de, es, fr, it, pt };
/** What the platform's logic says by itself, such as the name of a request: in the app's own tone. */
export const coreCatalogues: Record<keyof typeof catalogues, typeof coreEn> = {
  ...{ en: coreEn, el: coreEl, de: coreDe, es: coreEs, fr: coreFr, it: coreIt, pt: corePt },
};
/** Each language in its own words, so that everyone finds theirs. */
export const LANGUAGES: { id: keyof typeof catalogues; label: string }[] = [
  { id: "el", label: "Ελληνικά" },
  { id: "en", label: "English" },
  { id: "de", label: "Deutsch" },
  { id: "es", label: "Español" },
  { id: "fr", label: "Français" },
  { id: "it", label: "Italiano" },
  { id: "pt", label: "Português" },
];

/** The first of the phone's languages the app speaks. */
export function pickLanguage(preferred: readonly (string | null)[]): string {
  return preferred.find((code) => code !== null && code in catalogues) ?? FALLBACK_LANGUAGE;
}

/** The language to show: the one chosen in the settings, or the phone's. */
export function languageFor(choice: string | null): string {
  return pickLanguage([choice, ...getLocales().map((locale) => locale.languageCode)]);
}

/** Show another language. True when it was not the one on screen already. */
export async function showLanguage(language: string): Promise<boolean> {
  if (language === i18n.language) return false;
  await changeLanguage(language);
  return true;
}

/** Start i18next. Synchronous: the words are in the bundle, so no screen ever shows a key. */
export function startI18n(): void {
  if (i18n.isInitialized) return;
  // eslint-disable-next-line import/no-named-as-default-member -- `use` belongs to the instance
  void i18n.use(initReactI18next).init({
    lng: languageFor(null),
    fallbackLng: FALLBACK_LANGUAGE,
    resources: Object.fromEntries(
      LANGUAGES.map(({ id }) => {
        const core = coreCatalogues[id];
        return [id, { translation: catalogues[id], chat: core, common: core }];
      }),
    ),
    initAsync: false,
    returnNull: false,
    interpolation: { escapeValue: false },
  });
}
