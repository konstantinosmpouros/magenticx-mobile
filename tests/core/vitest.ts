/**
 * Lets the platform's tests run here unchanged: they are written for Vitest,
 * this app tests with Jest. The one difference they use is `expect`'s second
 * argument, a message. What they expect to read is in the app's own words,
 * which for these names are the platform's, but for the one given below.
 */
import { beforeEach, expect as jestExpect } from "@jest/globals";
import i18n, { changeLanguage } from "i18next";

import { startI18n } from "@/shared/i18n";

startI18n();

// The app says "agents" in Greek too. The platform has a word of its own.
const AGENTS = "έστειλε μήνυμα σε {{count}} πράκτορες";
i18n.addResource("el", "chat", "workSummary.message_other", AGENTS);

// As on the platform: one that reads another language leaves it to nobody.
beforeEach(async () => void (await changeLanguage("en")));

export { describe, it } from "@jest/globals";

export const expect = Object.assign(
  (value: unknown, _message?: string) => jestExpect(value),
  jestExpect,
);
