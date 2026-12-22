/**
 * The app's design tokens: the only place with raw colours and sizes.
 *
 * Black and white, both themes the same design inverted. Colour belongs to the
 * pet, so there is no accent token. Starting values: the look is still being
 * designed (docs/development/design.md).
 */
export type ColorToken = "background" | "surface" | "border" | "text" | "textMuted";
export type ThemeMode = "light" | "dark";

export const colors: Record<ThemeMode, Record<ColorToken, string>> = {
  light: {
    background: "#ffffff",
    surface: "#f4f4f5",
    border: "#e4e4e7",
    text: "#0a0a0c",
    textMuted: "#63636b",
  },
  dark: {
    background: "#0a0a0c",
    surface: "#17171a",
    border: "#2a2a2f",
    text: "#ffffff",
    textMuted: "#a1a1aa",
  },
};

export const spacing = { xs: 4, sm: 8, md: 16, lg: 24, xl: 32 } as const;

export const fontSize = { sm: 13, md: 16, lg: 20, xl: 28 } as const;
