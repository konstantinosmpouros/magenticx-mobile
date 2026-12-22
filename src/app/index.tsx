/** Placeholder start screen: proves the app runs. The designed home replaces it. */
import { useTranslation } from "react-i18next";
import { StyleSheet, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

import { fontSize, spacing } from "@/shared/theme/tokens";
import { useTheme } from "@/shared/theme/useTheme";
import { BrandMark } from "@/shared/ui/BrandMark";

export default function StartScreen() {
  const { t } = useTranslation();
  const { colors } = useTheme();
  return (
    <SafeAreaView style={[styles.screen, { backgroundColor: colors.background }]}>
      <BrandMark size={96} />
      <View style={styles.words}>
        <Text accessibilityRole="header" style={[styles.name, { color: colors.text }]}>
          {t("app.name")}
        </Text>
        <Text style={[styles.note, { color: colors.textMuted }]}>{t("app.foundation")}</Text>
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, alignItems: "center", justifyContent: "center", gap: spacing.lg },
  words: { alignItems: "center", gap: spacing.xs },
  name: { fontSize: fontSize.xl, fontWeight: "600" },
  note: { fontSize: fontSize.md },
});
