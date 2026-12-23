import { Linking } from "react-native";

export const isWeb = (href: string) => /^https?:\/\//i.test(href);

/** Only web addresses open: an answer must not reach another app through its own link. */
export const openLink = (href: string) => {
  if (isWeb(href)) void Linking.openURL(href);
};

const LONGEST = 38;

/** An address written out, as a person would say it: no `https`, no tail. */
export function shortAddress(href: string): string {
  const plain = href.replace(/^https?:\/\/(www\.)?/i, "").replace(/\/$/, "");
  return plain.length > LONGEST ? `${plain.slice(0, LONGEST - 1)}…` : plain;
}
