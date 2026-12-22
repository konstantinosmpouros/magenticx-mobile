/**
 * The interface language: the phone's, when the app has it, else English.
 *
 * The app has its own words because it has its own screens. Every string a
 * person reads comes from `locales/<language>.json`, with the same keys in each.
 */
import { getLocales } from "expo-localization";
import i18n from "i18next";
import { initReactI18next } from "react-i18next";

import el from "./locales/el.json";
import en from "./locales/en.json";

export const FALLBACK_LANGUAGE = "en";
export const catalogues = { en, el };

/** The first of the phone's languages the app speaks. */
export function pickLanguage(preferred: readonly (string | null)[]): string {
  return preferred.find((code) => code !== null && code in catalogues) ?? FALLBACK_LANGUAGE;
}

/** Start i18next. Synchronous: the words are in the bundle, so no screen ever shows a key. */
export function startI18n(): void {
  if (i18n.isInitialized) return;
  // eslint-disable-next-line import/no-named-as-default-member -- `use` belongs to the instance
  void i18n.use(initReactI18next).init({
    lng: pickLanguage(getLocales().map((locale) => locale.languageCode)),
    fallbackLng: FALLBACK_LANGUAGE,
    resources: { en: { translation: en }, el: { translation: el } },
    initAsync: false,
    returnNull: false,
    interpolation: { escapeValue: false },
  });
}
