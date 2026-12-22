/**
 * The web build, for looking at the app on a computer: the page itself goes to
 * sign in and comes back. A window of its own would lose sight of this one, since
 * the platform's pages ask the browser to keep them apart.
 */
export function openSignIn(url: string, _returnAddress: string): Promise<string | null> {
  window.location.assign(url);
  return new Promise(() => undefined);
}

/** The address this page was opened with, when it is the end of a sign-in. Taken out of the address bar at once. */
export function returnedAddress(): string | null {
  const { href, pathname, search } = window.location;
  if (!/[?&](code|error)=/.test(search)) return null;
  window.history.replaceState(null, "", pathname);
  return href;
}

/** What has to outlive the page. Only until the browser comes back, and only in this tab. */
export const attempts = {
  get: (key: string) => window.sessionStorage.getItem(key) ?? undefined,
  set: (key: string, value: string) => window.sessionStorage.setItem(key, value),
  delete: (key: string) => window.sessionStorage.removeItem(key),
};
