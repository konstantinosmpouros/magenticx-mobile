/** In place of the top while something is looked for: the words, which message it is, and the way to the next. */
import { useTranslation } from "react-i18next";
import { StyleSheet, TextInput, View } from "react-native";

import { typography } from "@/shared/theme/tokens";
import { useTheme } from "@/shared/theme/useTheme";
import { BarButton } from "@/shared/ui/BarButton";
import { Icon } from "@/shared/ui/Icon";
import { Txt } from "@/shared/ui/Txt";

import type { Find } from "../hooks/useFind";

export function FindBar({ query, look, at, total, step, close }: Find) {
  const { t } = useTranslation();
  const { mode, colors } = useTheme();
  return (
    <View style={styles.bar}>
      <View style={[styles.field, { backgroundColor: colors.soft }]}>
        <Icon name="find" size={20} color={colors.muted} />
        <TextInput
          autoFocus
          accessibilityLabel={t("manage.find")}
          placeholder={t("manage.find")}
          placeholderTextColor={colors.muted}
          selectionColor={colors.muted}
          cursorColor={colors.ink}
          keyboardAppearance={mode}
          onChangeText={look}
          onSubmitEditing={() => step(1)}
          submitBehavior="submit"
          autoCorrect={false}
          returnKeyType="search"
          maxFontSizeMultiplier={1.3}
          style={[typography.body, styles.input, { color: colors.ink }]}
        />
        {query.trim() ? (
          <Txt variant="small" color="muted" accessibilityLiveRegion="polite">
            {total > 0 ? `${at + 1}/${total}` : "0"}
          </Txt>
        ) : null}
      </View>
      <BarButton icon="up" label={t("find.before")} disabled={total < 2} onPress={() => step(-1)} />
      <BarButton
        icon="chevron"
        label={t("find.after")}
        disabled={total < 2}
        onPress={() => step(1)}
      />
      <BarButton icon="close" label={t("find.close")} onPress={close} />
    </View>
  );
}

const styles = StyleSheet.create({
  bar: { flexDirection: "row", alignItems: "center", paddingLeft: 16, paddingRight: 4 },
  field: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    height: 44,
    marginVertical: 4,
    paddingHorizontal: 14,
    borderRadius: 22,
  },
  input: { flex: 1, height: 44, lineHeight: undefined, padding: 0, outlineWidth: 0 },
});
