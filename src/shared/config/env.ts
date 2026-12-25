/**
 * The build's settings, checked once at start.
 *
 * `EXPO_PUBLIC_*` values are compiled into the app, so nothing here is secret. A
 * bad address stops the app at launch, not at the first request.
 */
import { z } from "zod";

const LOCAL_HOSTS = new Set(["localhost", "127.0.0.1", "10.0.2.2"]);

/** An origin such as `https://agents.magenticx.com`. Plain http only for the local stack. */
const ApiUrlSchema = z.url().transform((value, context) => {
  const url = new URL(value);
  const secure = url.protocol === "https:";
  if (!secure && !(url.protocol === "http:" && LOCAL_HOSTS.has(url.hostname))) {
    context.addIssue({ code: "custom", message: "must be https (http only for the local stack)" });
    return z.NEVER;
  }
  return url.origin;
});

/** `demo`: the sign-in screen also offers a look around without an account. */
type Env = { apiUrl: string; demo: boolean };

/** Read the settings from the build's values. Throws with the variable's name when one is wrong. */
export function parseEnv(values: { apiUrl: string | undefined; demo?: string }): Env {
  const result = ApiUrlSchema.safeParse(values.apiUrl);
  if (!result.success) {
    const reason = result.error.issues.map((issue) => issue.message).join(", ");
    throw new Error(`EXPO_PUBLIC_API_URL: ${reason}`);
  }
  return { apiUrl: result.data, demo: values.demo === "1" };
}

/** The settings of this build. Written out in full: Expo inlines only the literal name. */
export function readEnv(): Env {
  return parseEnv({
    apiUrl: process.env.EXPO_PUBLIC_API_URL,
    demo: process.env.EXPO_PUBLIC_DEMO,
  });
}
