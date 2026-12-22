/** The sentence being heard, out of the piece it belongs to. */
import { speakableText } from "@/core";

export function captionAt(piece: string, said: number): string {
  const text = speakableText(piece).replace(/\s+/g, " ");
  // The space is what ends a sentence: "1.3 seconds" is one.
  const sentences = text.split(/(?<=[.!?;…]\s)/);
  let left = said * text.length;
  for (const sentence of sentences) {
    left -= sentence.length;
    if (left < 0) return sentence.trim();
  }
  return (sentences.at(-1) ?? "").trim();
}
