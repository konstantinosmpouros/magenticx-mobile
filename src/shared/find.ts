/** Finding words in a text, whatever the capitals and the accents. */

/** Every letter plain, one for one, so a place in the result is the same place in the text. */
function plain(text: string): string {
  let out = "";
  for (let at = 0; at < text.length; at += 1) {
    const letter = text[at].normalize("NFD")[0].toLowerCase()[0];
    out += letter === "ς" ? "σ" : letter;
  }
  return out;
}

export const holds = (text: string, query: string): boolean =>
  plain(text.normalize("NFC")).includes(plain(query.trim().normalize("NFC")));

export type Part = { text: string; found: boolean };

/** The text cut where the words were found. */
export function cutAt(text: string, query: string): Part[] {
  const whole = text.normalize("NFC");
  const wanted = plain(query.trim().normalize("NFC"));
  if (!wanted) return [{ text: whole, found: false }];
  const within = plain(whole);
  const parts: Part[] = [];
  let from = 0;
  for (let at = within.indexOf(wanted); at >= 0; at = within.indexOf(wanted, from)) {
    if (at > from) parts.push({ text: whole.slice(from, at), found: false });
    from = at + wanted.length;
    parts.push({ text: whole.slice(at, from), found: true });
  }
  if (from < whole.length) parts.push({ text: whole.slice(from), found: false });
  return parts;
}
