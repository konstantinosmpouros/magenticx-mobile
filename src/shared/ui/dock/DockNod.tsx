/** What the person just said, as one word over the pet. The screen itself tells a screen reader. */
import { StyleSheet, View } from "react-native";
import Animated, { FadeOutUp, ZoomIn } from "react-native-reanimated";

import { useTheme } from "@/shared/theme/useTheme";
import { Icon } from "@/shared/ui/Icon";
import { Txt } from "@/shared/ui/Txt";

type NodProps = { yes: boolean; word: string; top: number };

export function DockNod({ yes, word, top }: NodProps) {
  const { colors } = useTheme();
  return (
    <Animated.View
      entering={ZoomIn.duration(160)}
      exiting={FadeOutUp.duration(180)}
      pointerEvents="none"
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      style={[styles.place, { top }]}
    >
      <View style={[styles.pill, { backgroundColor: colors.ink, borderColor: colors.background }]}>
        <Icon name={yes ? "check" : "close"} size={18} color={colors.onInk} />
        <Txt variant="small" color="onInk" maxFontSizeMultiplier={1.3} numberOfLines={1}>
          {word}
        </Txt>
      </View>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  place: { position: "absolute", left: 24, right: 24, alignItems: "center" },
  pill: {
    flexDirection: "row",
    alignItems: "center",
    gap: 7,
    paddingVertical: 7,
    paddingLeft: 13,
    paddingRight: 17,
    borderRadius: 22,
    // Seen as its own thing over the dock, which has the same colour.
    borderWidth: 3,
  },
});
