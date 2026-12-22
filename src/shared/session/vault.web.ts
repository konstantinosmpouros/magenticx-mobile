/**
 * A browser has no place where a script cannot read a token, and the web build is
 * only for looking at the app on a computer. So nothing is kept: a reload asks again.
 */
import type { KeptSession } from "./schemas";

export async function readVault(): Promise<KeptSession | null> {
  return null;
}

export async function writeVault(_session: KeptSession): Promise<void> {}

export async function clearVault(): Promise<void> {}
