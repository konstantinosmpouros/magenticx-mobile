/**
 * Lets the platform's tests run here unchanged: they are written for Vitest,
 * this app tests with Jest. The one difference they use is `expect`'s second
 * argument, a message.
 */
import { expect as jestExpect } from "@jest/globals";

export { describe, it } from "@jest/globals";

export const expect = Object.assign(
  (value: unknown, _message?: string) => jestExpect(value),
  jestExpect,
);
