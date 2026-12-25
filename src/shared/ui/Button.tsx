/** The one thing a panel asks for, and the quieter one beside it. */
import type { ReactElement } from "react";
import { Pressable, StyleSheet } from "react-native";

import { useTheme } from "@/shared/theme/useTheme";

import { Icon, type IconName } from "./Icon";
import { Txt } from "./Txt";

type ButtonProps = {
  label: string;
  /** One of the app's icons, or a mark with its own colours. */
  icon?: IconName | ReactElement;
  quiet?: boolean;
  disabled?: boolean;
  onPress: () => void;
};

export function Button({ label, icon, quiet = false, disabled = false, onPress }: ButtonProps) {
  const { colors } = useTheme();
  const color = quiet ? "ink" : "onInk";
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ disabled }}
      disabled={disabled}
      onPress={onPress}
      style={({ pressed }) => [
        styles.button,
        {
          backgroundColor: quiet ? colors.soft : colors.ink,
          opacity: disabled ? 0.4 : pressed ? 0.7 : 1,
        },
      ]}
    >
      {typeof icon === "string" ? <Icon name={icon} size={20} color={colors[color]} /> : icon}
      <Txt variant="label" color={color} numberOfLines={1} maxFontSizeMultiplier={1.3}>
        {label}
      </Txt>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  button: {
    flex: 1,
    minHeight: 52,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    paddingHorizontal: 18,
    borderRadius: 26,
  },
});
