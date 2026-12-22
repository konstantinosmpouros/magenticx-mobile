/**
 * The app's design tokens: the only place with raw colours, sizes and typefaces.
 *
 * Pure black and white, both themes the same design inverted. Colour belongs to
 * the pet alone, so there is no accent token (docs/development/design.md).
 */
import { Platform, type TextStyle } from "react-native";

export type ColorToken = "background" | "ink" | "onInk" | "soft" | "line" | "muted";
export type ThemeMode = "light" | "dark";

export const colors: Record<ThemeMode, Record<ColorToken, string>> = {
  light: {
    background: "#ffffff",
    ink: "#000000",
    onInk: "#ffffff",
    soft: "#f2f2f2",
    line: "#dcdcdc",
    muted: "#666666",
  },
  dark: {
    background: "#000000",
    ink: "#ffffff",
    onInk: "#000000",
    soft: "#181818",
    line: "#303030",
    muted: "#a3a3a3",
  },
};

export const spacing = { xs: 4, sm: 8, md: 12, gutter: 20, lg: 24, xl: 34 } as const;

/** Every box is round: panels, cards, what sits beside or inside them, and small marks. */
export const radius = { sheet: 34, card: 30, inner: 24, mark: 8 } as const;

/** The smallest comfortable target for a finger. */
export const TOUCH = 44;

/** Geologica: one family, drawn for Greek too. The names are the loaded font files. */
export const fonts = {
  regular: "Geologica_400Regular",
  medium: "Geologica_500Medium",
  semibold: "Geologica_600SemiBold",
  /** The phone's own, for code and commands. */
  mono: Platform.select({ ios: "ui-monospace", default: "monospace" }),
} as const;

export type TextVariant = "title" | "heading" | "label" | "body" | "small";

/**
 * Four sizes for the whole app: 28 the one title of a screen, 20 what matters in
 * it, 16 to read, 14 for the details. No screen sets a size of its own.
 */
export const typography: Record<TextVariant, TextStyle> = {
  title: { fontFamily: fonts.semibold, fontSize: 28, lineHeight: 33, letterSpacing: -0.7 },
  heading: { fontFamily: fonts.semibold, fontSize: 20, lineHeight: 25, letterSpacing: -0.3 },
  label: { fontFamily: fonts.medium, fontSize: 16, lineHeight: 22 },
  body: { fontFamily: fonts.regular, fontSize: 16, lineHeight: 24 },
  small: { fontFamily: fonts.regular, fontSize: 14, lineHeight: 20 },
};
