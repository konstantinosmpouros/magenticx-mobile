/**
 * Where the session is kept: the Keychain on iPhone, the Keystore on Android.
 *
 * Only this phone, only unlocked, never in a backup. In two parts, because the
 * vault is made for small values and a pair of tokens is not one.
 */
import * as SecureStore from "expo-secure-store";

import { KeptSessionSchema, type KeptSession } from "./schemas";

const OPTIONS: SecureStore.SecureStoreOptions = {
  keychainAccessible: SecureStore.WHEN_UNLOCKED_THIS_DEVICE_ONLY,
};
const REFRESH = "session.refresh";
const REST = "session.rest";

/** One change at a time: a sign-out during a renewal must be the last word. */
let last: Promise<void> = Promise.resolve();
function inTurn(change: () => Promise<void>): Promise<void> {
  last = last.catch(() => undefined).then(change);
  return last;
}

/** The kept session, or `null` when there is none or it cannot be read any more. */
export async function readVault(): Promise<KeptSession | null> {
  try {
    const [refresh, rest] = await Promise.all([
      SecureStore.getItemAsync(REFRESH, OPTIONS),
      SecureStore.getItemAsync(REST, OPTIONS),
    ]);
    if (!refresh || !rest) return null;
    return KeptSessionSchema.parse({ ...JSON.parse(rest), refresh });
  } catch {
    // Such as a vault whose key went with a restored phone: signing in again fixes it.
    return null;
  }
}

export function writeVault({ refresh, ...rest }: KeptSession): Promise<void> {
  return inTurn(async () => {
    // The refresh token first: the old one has just been spent.
    await SecureStore.setItemAsync(REFRESH, refresh, OPTIONS);
    await SecureStore.setItemAsync(REST, JSON.stringify(rest), OPTIONS);
  });
}

export function clearVault(): Promise<void> {
  return inTurn(async () => {
    await SecureStore.deleteItemAsync(REFRESH, OPTIONS);
    await SecureStore.deleteItemAsync(REST, OPTIONS);
  });
}
