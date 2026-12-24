/** Has the next conversation be private. While it is on, words under the bar say what that means. */
import { useTranslation } from "react-i18next";
import { Pressable, StyleSheet, View } from "react-native";
import Animated, { FadeIn, FadeOut } from "react-native-reanimated";

import { spacing, TOUCH } from "@/shared/theme/tokens";
import { useTheme } from "@/shared/theme/useTheme";
import { Icon } from "@/shared/ui/Icon";
import { Txt } from "@/shared/ui/Txt";
import { useWorkspace } from "@/shared/workspace";

const DISC = 40;

export function PrivateSwitch() {
  const { t } = useTranslation();
  const { colors } = useTheme();
  const on = useWorkspace((work) => work.hidden);
  const hide = useWorkspace((work) => work.hide);
  const reach = (TOUCH - DISC) / 2;
  return (
    <Pressable
      accessibilityRole="switch"
      accessibilityLabel={t("private.title")}
      accessibilityHint={t("private.line")}
      accessibilityState={{ checked: on }}
      onPress={() => hide(!on)}
      // Not towards the bell, which is right beside it.
      hitSlop={{ top: reach, bottom: reach, left: reach }}
      style={({ pressed }) => [
        styles.disc,
        { backgroundColor: on ? colors.ink : undefined, opacity: pressed ? 0.5 : 1 },
      ]}
    >
      <Icon name="private" color={on ? colors.onInk : colors.ink} />
    </Pressable>
  );
}

export function PrivateWords() {
  const { t } = useTranslation();
  const on = useWorkspace((work) => work.hidden);
  return (
    <View pointerEvents="none" style={styles.words} accessibilityLiveRegion="polite">
      {on ? (
        <Animated.View entering={FadeIn.duration(200)} exiting={FadeOut.duration(100)}>
          <Txt variant="heading" style={styles.middle}>
            {t("private.title")}
          </Txt>
          <Txt variant="small" color="muted" style={styles.middle}>
            {t("private.line")}
          </Txt>
        </Animated.View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  words: { paddingTop: 10, paddingHorizontal: spacing.lg },
  middle: { textAlign: "center" },
  disc: {
    width: DISC,
    height: DISC,
    borderRadius: DISC / 2,
    alignItems: "center",
    justifyContent: "center",
    marginRight: 4,
  },
});
