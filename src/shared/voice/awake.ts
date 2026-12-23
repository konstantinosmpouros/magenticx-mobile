/** Keeps the screen on while somebody talks or listens, who has no reason to touch it. */
import { activateKeepAwakeAsync, deactivateKeepAwake } from "expo-keep-awake";

/** Who wants it on. It may go dark when nobody does. */
const wanted = new Set<string>();

export function keepAwake(who: string, on: boolean): void {
  if (wanted.has(who) === on) return;
  if (on) wanted.add(who);
  else wanted.delete(who);
  // Refused when the app is being put away, and then there is no screen to keep on.
  void (on ? activateKeepAwakeAsync(who) : deactivateKeepAwake(who)).catch(() => undefined);
}
