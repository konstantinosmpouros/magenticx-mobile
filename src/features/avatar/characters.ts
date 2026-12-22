/** The characters: small furry ones of our own, never humans and never ordinary animals. */
import type { ImageSourcePropType } from "react-native";

import type { AvatarLook } from "@/shared/preferences";

/** The ground behind each is its coat's colour, quieter: top and bottom, by day and by night. Artwork, not theme. */
const GROUNDS = {
  aurora: { light: ["#bab6e1", "#efe1f4"], dark: ["#2d2c43", "#0e121b"] },
  sky: { light: ["#a7c6e1", "#e5eef4"], dark: ["#253342", "#0c1119"] },
  ink: { light: ["#868ca8", "#c7cce3"], dark: ["#181b2c", "#090b10"] },
  violet: { light: ["#c5bce2", "#e9e3f3"], dark: ["#312e43", "#10101a"] },
  rose: { light: ["#ddbacb", "#f4e9ed"], dark: ["#3b2e3a", "#140f15"] },
  berry: { light: ["#bb96ae", "#e9d3e0"], dark: ["#2d1f2e", "#0f0c12"] },
  coral: { light: ["#dec0b9", "#f0e4de"], dark: ["#3b3033", "#151113"] },
  sun: { light: ["#dccaa3", "#f2efe0"], dark: ["#3a342a", "#151211"] },
  lime: { light: ["#b4c89f", "#eaefdd"], dark: ["#2b3428", "#0e1210"] },
  mint: { light: ["#b4d6d0", "#e6f1ed"], dark: ["#2b393c", "#0d1416"] },
  teal: { light: ["#96bfc5", "#d1e7e8"], dark: ["#1e3038", "#0b1015"] },
  snow: { light: ["#e1e5ed", "#f8f8fa"], dark: ["#3d3f47", "#14151a"] },
  smoke: { light: ["#8e9199", "#cecfd6"], dark: ["#1b1d26", "#0a0b0f"] },
  cocoa: { light: ["#a99892", "#e1d4cd"], dark: ["#262023", "#0d0c0f"] },
  peach: { light: ["#e2ccc3", "#f4efec"], dark: ["#3d3537", "#151214"] },
  dusk: { light: ["#cdaec8", "#eee0d5"], dark: ["#342939", "#0e0e16"] },
} as const satisfies Record<string, Record<"light" | "dark", readonly [string, string]>>;

const one = (id: string, coat: keyof typeof GROUNDS, picture: ImageSourcePropType) => ({
  id,
  name: id[0]!.toUpperCase() + id.slice(1),
  coat,
  ground: GROUNDS[coat],
  picture,
});

/** The same ones, in the same order and coats, as in `stage/engine/fluffs.ts` (a test compares them). */
export const CHARACTERS = [
  one("auri", "aurora", require("@/assets/images/avatars/auri.webp")),
  one("lio", "sun", require("@/assets/images/avatars/lio.webp")),
  one("rodi", "peach", require("@/assets/images/avatars/rodi.webp")),
  one("asti", "rose", require("@/assets/images/avatars/asti.webp")),
  one("gala", "sky", require("@/assets/images/avatars/gala.webp")),
  one("pino", "mint", require("@/assets/images/avatars/pino.webp")),
  one("flam", "coral", require("@/assets/images/avatars/flam.webp")),
  one("neri", "sky", require("@/assets/images/avatars/neri.webp")),
  one("vio", "violet", require("@/assets/images/avatars/vio.webp")),
  one("dili", "dusk", require("@/assets/images/avatars/dili.webp")),
  one("petri", "smoke", require("@/assets/images/avatars/petri.webp")),
  one("chio", "snow", require("@/assets/images/avatars/chio.webp")),
  one("moso", "lime", require("@/assets/images/avatars/moso.webp")),
  one("rozi", "rose", require("@/assets/images/avatars/rozi.webp")),
  one("thal", "teal", require("@/assets/images/avatars/thal.webp")),
  one("menta", "mint", require("@/assets/images/avatars/menta.webp")),
  one("vissi", "berry", require("@/assets/images/avatars/vissi.webp")),
  one("levi", "violet", require("@/assets/images/avatars/levi.webp")),
  one("koko", "cocoa", require("@/assets/images/avatars/koko.webp")),
  one("nyx", "ink", require("@/assets/images/avatars/nyx.webp")),
  one("kapno", "smoke", require("@/assets/images/avatars/kapno.webp")),
  one("lina", "sun", require("@/assets/images/avatars/lina.webp")),
  one("lachi", "lime", require("@/assets/images/avatars/lachi.webp")),
  one("veri", "peach", require("@/assets/images/avatars/veri.webp")),
];

export type Character = (typeof CHARACTERS)[number];

export const PLAIN: AvatarLook = { hat: "none", glasses: "none" };

export const characterOf = (id: string): Character =>
  CHARACTERS.find((each) => each.id === id) ?? CHARACTERS[0]!;
