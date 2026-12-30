/** The top of a screen you can go back from: the arrow and who you are with. */
import { useRouter } from "expo-router";
import { useTranslation } from "react-i18next";
import { Pressable, StyleSheet, View } from "react-native";

import { spacing, TOUCH } from "@/shared/theme/tokens";
import { useTheme } from "@/shared/theme/useTheme";

import { Icon } from "./Icon";
import { Txt } from "./Txt";

type BackBarProps = {
  title?: string;
  /** After going back, such as opening the panel this screen came from. */
  onLeft?: () => void;
};

export function BackBar({ title, onLeft }: BackBarProps) {
  const { t } = useTranslation();
  const { colors } = useTheme();
  const router = useRouter();
  // Opened from a link there is nothing behind, so back means home.
  const back = () => {
    if (router.canGoBack()) router.back();
    else router.replace("/");
    onLeft?.();
  };
  return (
    <View style={styles.bar}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={t("common.back")}
        onPress={back}
        style={styles.button}
      >
        <Icon name="back" color={colors.ink} />
      </Pressable>
      {title ? (
        <Txt variant="label" accessibilityRole="header" numberOfLines={1} style={styles.title}>
          {title}
        </Txt>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  bar: { flexDirection: "row", alignItems: "center", height: 52, paddingLeft: 8 },
  title: { flex: 1, marginRight: spacing.gutter },
  button: { width: TOUCH, height: TOUCH, alignItems: "center", justifyContent: "center" },
});
