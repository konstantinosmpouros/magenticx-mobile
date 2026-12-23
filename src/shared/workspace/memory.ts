/**
 * How many conversations stay on the phone. Each holds everything that was said and done in
 * it, so only the last ones that were used do. The others are asked for again when opened.
 */
import type { Conversation } from "./types";

const MOST = 5;

/** The ones that were used, the last one at the end. */
let used: string[] = [];

export function markUsed(id: string): void {
  used = [...used.filter((other) => other !== id), id];
}

/** It began here, and the platform gave it another name. */
export function renameUsed(id: string, name: string): void {
  used = used.map((other) => (other === id ? name : other));
}

/** The ones to let go of. Never one that is `needed`, however long ago it was used. */
export function outOfUse(
  conversations: Record<string, Conversation>,
  needed: (conversation: Conversation) => boolean,
): string[] {
  used = used.filter((id) => id in conversations);
  // One that was brought and never opened counts as the oldest.
  const others = Object.keys(conversations).filter((id) => !used.includes(id));
  return [...others, ...used].slice(0, -MOST).filter((id) => !needed(conversations[id]));
}

export function forgetUsed(): void {
  used = [];
}
