/** The one title of a screen, which opens the choice of who it is. The line below it says how things are. */
import { Pressable, StyleSheet, View } from "react-native";
import Animated, { FadeIn } from "react-native-reanimated";

import { spacing } from "@/shared/theme/tokens";
import { useTheme } from "@/shared/theme/useTheme";
import { Icon } from "@/shared/ui/Icon";
import { Txt } from "@/shared/ui/Txt";

import { PrivateMark } from "./PrivateMark";

type TitleProps = {
  name: string;
  line: string;
  /** What a screen reader says of the button, and of what it does. */
  label: string;
  hint: string;
  /** What is said here stays out of every list. */
  secret?: boolean;
  onPress: () => void;
};

export function TitleButton({ name, line, label, hint, secret = false, onPress }: TitleProps) {
  const { colors } = useTheme();
  return (
    <View pointerEvents="box-none" style={styles.place}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={label}
        accessibilityHint={hint}
        onPress={onPress}
        style={({ pressed }) => [styles.button, { opacity: pressed ? 0.6 : 1 }]}
      >
        <Txt variant="title" numberOfLines={1} style={styles.name}>
          {name}
        </Txt>
        <View style={[styles.arrow, { backgroundColor: colors.soft }]}>
          <Icon name="chevron" size={18} color={colors.ink} />
        </View>
      </Pressable>
      <View style={styles.below}>
        {secret ? <PrivateMark size={18} /> : null}
        <Animated.View
          key={line}
          entering={FadeIn}
          accessibilityLiveRegion="polite"
          style={styles.name}
        >
          <Txt variant="small" color="muted" numberOfLines={2}>
            {line}
          </Txt>
        </Animated.View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  place: { paddingHorizontal: spacing.lg, paddingTop: 14 },
  button: {
    flexDirection: "row",
    alignItems: "center",
    alignSelf: "flex-start",
    gap: 10,
    minHeight: 48,
    maxWidth: "100%",
  },
  name: { flexShrink: 1 },
  below: { flexDirection: "row", alignItems: "center", gap: 6 },
  arrow: {
    width: 30,
    height: 30,
    borderRadius: 15,
    alignItems: "center",
    justifyContent: "center",
  },
});
