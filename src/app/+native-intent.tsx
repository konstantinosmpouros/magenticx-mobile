/** Which screen an address from outside opens. The router asks before it looks for one. */

/**
 * The browser brings a sign-in back on the platform's own address (`/app/sign-in`,
 * `/app/preview/sign-in`). The sign-in that waits reads the code itself, so all the
 * router has to do is stay on its screen, and the code never becomes part of a route.
 */
export function redirectSystemPath({ path }: { path: string; initial: boolean }): string {
  return /^(https:\/\/[^/?#]+)?\/app\/(preview\/)?sign-in([?#]|$)/.test(path) ? "/sign-in" : path;
}
