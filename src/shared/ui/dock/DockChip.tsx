/** The one chip of the open bar, beside the plus: who it is written to, or what the message is for. */
import { Pressable, StyleSheet, View } from "react-native";

import { useTheme } from "@/shared/theme/useTheme";
import { Icon, type IconName } from "@/shared/ui/Icon";
import { Txt } from "@/shared/ui/Txt";

import { BUTTON } from "./geometry";

const HEIGHT = 32;

type DockChipProps = {
  icon?: IconName;
  label: string;
  /** What a touch does: `chevron` opens a choice, `close` takes it away. */
  end: "chevron" | "close";
  /** What a screen reader says. */
  spoken: string;
  hint?: string;
  onPress: () => void;
};

export function DockChip({ icon, label, end, spoken, hint, onPress }: DockChipProps) {
  const { colors } = useTheme();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={spoken}
      accessibilityHint={hint}
      onPress={onPress}
      hitSlop={{ top: 4, bottom: 4 }}
      style={({ pressed }) => [styles.chip, { opacity: pressed ? 0.6 : 1 }]}
    >
      <View style={[styles.tint, { backgroundColor: colors.onInk }]} />
      {icon ? <Icon name={icon} size={16} color={colors.onInk} /> : null}
      <Txt
        variant="small"
        color="onInk"
        numberOfLines={1}
        maxFontSizeMultiplier={1.2}
        style={styles.label}
      >
        {label}
      </Txt>
      <Icon name={end} size={16} color={colors.onInk} />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  chip: {
    height: HEIGHT,
    marginVertical: (BUTTON - HEIGHT) / 2,
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    paddingLeft: 12,
    paddingRight: 8,
    borderRadius: HEIGHT / 2,
    overflow: "hidden",
  },
  tint: { ...StyleSheet.absoluteFill, opacity: 0.16 },
  label: { flexShrink: 1 },
});
