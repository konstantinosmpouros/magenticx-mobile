/**
 * Lets the platform's tests run here unchanged: they are written for Vitest,
 * this app tests with Jest. The one difference they use is `expect`'s second
 * argument, a message. What they expect to read is in the app's own words,
 * which for these names are the platform's.
 */
import { expect as jestExpect } from "@jest/globals";

import { startI18n } from "@/shared/i18n";

startI18n();

export { describe, it } from "@jest/globals";

export const expect = Object.assign(
  (value: unknown, _message?: string) => jestExpect(value),
  jestExpect,
);
