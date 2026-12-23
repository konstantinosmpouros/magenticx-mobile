/** Stands in for the platform's `shared/lib/i18n/format`: numbers as the language on the screen writes them. */
import { i18n } from "./i18n";

export const formatNumber = (value: number): string =>
  new Intl.NumberFormat(i18n.language).format(value);
