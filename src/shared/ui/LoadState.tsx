/** In place of something the platform holds, while it is not here: on its way, or why not and how to try again. */
import { useTranslation } from "react-i18next";
import { Pressable, StyleSheet, View } from "react-native";

import { spacing } from "@/shared/theme/tokens";
import { useTheme } from "@/shared/theme/useTheme";
import type { Loading } from "@/shared/workspace";

import { Txt } from "./Txt";

type LoadStateProps = { state: Exclude<Loading, "ready">; onRetry: () => void };

export function LoadState({ state, onRetry }: LoadStateProps) {
  const { t } = useTranslation();
  const { colors } = useTheme();
  return (
    <View style={styles.place} accessibilityLiveRegion="polite">
      <Txt color="muted">{t(`load.${state}`)}</Txt>
      {state === "loading" ? null : (
        <Pressable
          accessibilityRole="button"
          onPress={onRetry}
          style={({ pressed }) => [
            styles.again,
            { borderColor: colors.ink, opacity: pressed ? 0.5 : 1 },
          ]}
        >
          <Txt variant="label">{t("load.again")}</Txt>
        </Pressable>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  place: { alignItems: "flex-start", gap: spacing.md },
  again: {
    minHeight: 46,
    justifyContent: "center",
    paddingHorizontal: 18,
    borderRadius: 23,
    borderWidth: 1.5,
  },
});
