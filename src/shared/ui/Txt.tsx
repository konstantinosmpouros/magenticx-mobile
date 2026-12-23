/** All text on screen: a size from the type scale, in a colour from the theme. Lines break evenly, without a lone last word. */
import { Platform, Text, type TextProps } from "react-native";

import { typography, type ColorToken, type TextVariant } from "@/shared/theme/tokens";
import { useTheme } from "@/shared/theme/useTheme";

export type TxtProps = TextProps & { variant?: TextVariant; color?: ColorToken };

/** The accent of a capital (Έ) stands before its letter. Android cuts what is outside the first letter's place, so it gets a hair of room. */
export const accentRoom = (text: string): string =>
  Platform.OS === "android" && /^[ΆΈΉΊΌΎΏ]/.test(text) ? "\u2009" : "";

export function Txt({ variant = "body", color = "ink", style, children, ...rest }: TxtProps) {
  const theme = useTheme();
  return (
    <Text
      textBreakStrategy="balanced"
      lineBreakStrategyIOS="push-out"
      {...rest}
      style={[typography[variant], { color: theme.colors[color] }, style]}
    >
      {typeof children === "string" ? accentRoom(children) + children : children}
    </Text>
  );
}
