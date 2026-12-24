/** Has the next conversation be private. While it is on, it says what that means. */
import { useTranslation } from "react-i18next";
import { Pressable, StyleSheet, View } from "react-native";
import Animated, { FadeIn, FadeOut } from "react-native-reanimated";

import { spacing, TOUCH } from "@/shared/theme/tokens";
import { useTheme } from "@/shared/theme/useTheme";
import { Icon } from "@/shared/ui/Icon";
import { Txt } from "@/shared/ui/Txt";
import { useWorkspace } from "@/shared/workspace";

/** The control's own disc, and the bar's margin over it. */
const DISC = 40;

export function PrivateSwitch() {
  const { t } = useTranslation();
  const { colors } = useTheme();
  const on = useWorkspace((work) => work.hidden);
  const hide = useWorkspace((work) => work.hide);
  return (
    <View pointerEvents="box-none" style={styles.place}>
      <View style={styles.words} accessibilityLiveRegion="polite">
        {on ? (
          <Animated.View entering={FadeIn.duration(200)} exiting={FadeOut.duration(100)}>
            <Txt variant="heading">{t("private.title")}</Txt>
            <Txt variant="small" color="muted">
              {t("private.line")}
            </Txt>
          </Animated.View>
        ) : null}
      </View>
      <Pressable
        accessibilityRole="switch"
        accessibilityLabel={t("private.title")}
        accessibilityHint={t("private.line")}
        accessibilityState={{ checked: on }}
        onPress={() => hide(!on)}
        hitSlop={(TOUCH + 4 - DISC) / 2}
        style={({ pressed }) => [
          styles.disc,
          { backgroundColor: on ? colors.ink : undefined, opacity: pressed ? 0.5 : 1 },
        ]}
      >
        <Icon name="private" color={on ? colors.onInk : colors.ink} />
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  place: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: spacing.md,
    paddingTop: 6,
    paddingLeft: spacing.lg,
    // In one line with the bell over it.
    paddingRight: 12,
  },
  words: { flex: 1, paddingTop: 6 },
  disc: {
    width: DISC,
    height: DISC,
    borderRadius: DISC / 2,
    alignItems: "center",
    justifyContent: "center",
  },
});
