/** All text on screen: a size from the type scale, in a colour from the theme. Lines break evenly, without a lone last word. */
import { Text, type TextProps } from "react-native";

import { typography, type ColorToken, type TextVariant } from "@/shared/theme/tokens";
import { useTheme } from "@/shared/theme/useTheme";

export type TxtProps = TextProps & { variant?: TextVariant; color?: ColorToken };

export function Txt({ variant = "body", color = "ink", style, ...rest }: TxtProps) {
  const theme = useTheme();
  return (
    <Text
      textBreakStrategy="balanced"
      lineBreakStrategyIOS="push-out"
      {...rest}
      style={[typography[variant], { color: theme.colors[color] }, style]}
    />
  );
}
