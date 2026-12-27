/** Looks through a long list. It keeps its own text: written back into it at every letter, fast typing loses some. */
import { useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { Pressable, StyleSheet, TextInput, View, type TextInputInstance } from "react-native";

import { radius, TOUCH, typography } from "@/shared/theme/tokens";
import { useTheme } from "@/shared/theme/useTheme";
import { Icon } from "@/shared/ui/Icon";

type SearchFieldProps = {
  /** What it looks through, for a screen reader. */
  label: string;
  /** What was looked for when the page was left. */
  before: string;
  onSearch: (text: string) => void;
};

export function SearchField({ label, before, onSearch }: SearchFieldProps) {
  const { t } = useTranslation();
  const { mode, colors } = useTheme();
  const field = useRef<TextInputInstance>(null);
  const [full, setFull] = useState(before !== "");
  const write = (text: string) => {
    setFull(text !== "");
    onSearch(text);
  };
  return (
    <View style={[styles.field, { backgroundColor: colors.soft }]}>
      <Icon name="find" size={20} color={colors.muted} />
      <TextInput
        ref={field}
        defaultValue={before}
        accessibilityLabel={label}
        placeholder={t("settings.months.search")}
        placeholderTextColor={colors.muted}
        selectionColor={colors.muted}
        cursorColor={colors.ink}
        keyboardAppearance={mode}
        onChangeText={write}
        autoCorrect={false}
        returnKeyType="search"
        maxFontSizeMultiplier={1.3}
        style={[typography.body, styles.input, { color: colors.ink }]}
      />
      {full ? (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={t("settings.months.clear")}
          onPress={() => {
            field.current?.clear();
            write("");
          }}
          style={({ pressed }) => [styles.clear, { opacity: pressed ? 0.5 : 1 }]}
        >
          <Icon name="close" size={18} color={colors.muted} />
        </Pressable>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  field: {
    height: 48,
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    paddingLeft: 18,
    paddingRight: 4,
    borderRadius: radius.inner,
  },
  input: { flex: 1, height: 48, lineHeight: undefined, padding: 0, outlineWidth: 0 },
  clear: { width: TOUCH, height: TOUCH, alignItems: "center", justifyContent: "center" },
});
