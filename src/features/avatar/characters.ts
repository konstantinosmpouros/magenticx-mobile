/* eslint-disable @typescript-eslint/no-require-imports -- the models are files of the app, like its pictures */
/** The four characters: our own creatures, never humans and never ordinary animals. */
import type { AvatarLook } from "@/shared/preferences";

export type CharacterId = "nubo" | "umbro" | "petro" | "lumo";

/** The ground behind each is its own colour, quieter: top and bottom, by day and by night. Artwork, not theme. */
export const CHARACTERS = [
  {
    ...{ id: "nubo", name: "Nubo", hats: true },
    picture: require("@/assets/images/avatars/nubo.webp"),
    model: require("@/assets/avatar/nubo.glb"),
    ground: { light: ["#aebacb", "#e3e8ee"], dark: ["#222b3c", "#080a10"] },
    colors: ["#b9c6da", "#eadfcd", "#dcb9b4", "#b4cdb9", "#8d8f9c"],
  },
  {
    // Its hood is already on its head.
    ...{ id: "umbro", name: "Umbro", hats: false },
    picture: require("@/assets/images/avatars/umbro.webp"),
    model: require("@/assets/avatar/umbro.glb"),
    ground: { light: ["#adafcb", "#e2e1ee"], dark: ["#22243f", "#08080f"] },
    colors: ["#27324d", "#4c2b3a", "#2c4238", "#5a4c3e", "#2b2b32"],
  },
  {
    ...{ id: "petro", name: "Petro", hats: true },
    picture: require("@/assets/images/avatars/petro.webp"),
    model: require("@/assets/avatar/petro.glb"),
    ground: { light: ["#cdc0b0", "#efe9df"], dark: ["#33291f", "#0d0a08"] },
    colors: ["#e9e4dc", "#c6d2d9", "#dcc0ae", "#b9c8b4", "#3a3d45"],
  },
  {
    ...{ id: "lumo", name: "Lumo", hats: true },
    picture: require("@/assets/images/avatars/lumo.webp"),
    model: require("@/assets/avatar/lumo.glb"),
    ground: { light: ["#b1bfc6", "#e5ebed"], dark: ["#1f2a30", "#090c0e"] },
    colors: ["#dfe1e4", "#e9dcc4", "#b5c6da", "#cab9cb", "#3c404a"],
  },
] as const;

export type Character = (typeof CHARACTERS)[number];

export const PLAIN: AvatarLook = { hat: "none", glasses: "none", color: 0 };

export const characterOf = (id: string): Character =>
  CHARACTERS.find((one) => one.id === id) ?? CHARACTERS[0];
