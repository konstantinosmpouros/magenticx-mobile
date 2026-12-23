/** A small quiet control under a message. It takes little room, and a finger finds more of it than it shows. */
import type { Ref } from "react";
import { Pressable, StyleSheet, type ViewInstance } from "react-native";

import { useTheme } from "@/shared/theme/useTheme";
import { Icon, type IconName } from "@/shared/ui/Icon";

type ActionButtonProps = {
  icon: IconName;
  label: string;
  onPress: () => void;
  /** Chosen, or going on now. */
  on?: boolean;
  disabled?: boolean;
  ref?: Ref<ViewInstance>;
};

export function ActionButton({ icon, label, onPress, on, disabled, ref }: ActionButtonProps) {
  const { colors } = useTheme();
  return (
    <Pressable
      ref={ref}
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ selected: on, disabled }}
      disabled={disabled}
      onPress={onPress}
      hitSlop={{ top: 6, bottom: 6, left: 2, right: 2 }}
      style={({ pressed }) => [styles.button, { opacity: disabled ? 0.3 : pressed ? 0.4 : 1 }]}
    >
      <Icon name={icon} size={19} color={on ? colors.ink : colors.muted} solid={on} />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  button: { width: 38, height: 32, alignItems: "center", justifyContent: "center" },
});
