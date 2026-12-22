/** The phone's own browser, opened over the app for signing in. The app sees only the address it comes back with. */
import * as WebBrowser from "expo-web-browser";

/** Open `url` and wait. Returns the address the browser came back with, or `null` when the person closed it. */
export async function openSignIn(url: string, returnAddress: string): Promise<string | null> {
  const result = await WebBrowser.openAuthSessionAsync(url, returnAddress);
  return result.type === "success" ? result.url : null;
}

/** Only the web build leaves its page to sign in, and has something to pick up when it starts again. */
export function returnedAddress(): string | null {
  return null;
}

/** What has to be remembered while the browser is open. */
export const attempts = new Map<string, string>();
