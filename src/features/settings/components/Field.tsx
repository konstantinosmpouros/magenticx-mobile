/** A field with what it asks for over it. It keeps its own text: only the end of it matters here. */
import { StyleSheet, TextInput } from "react-native";

import { radius, typography } from "@/shared/theme/tokens";
import { useTheme } from "@/shared/theme/useTheme";
import { Txt } from "@/shared/ui/Txt";

type FieldProps = {
  label: string;
  hint?: string;
  value: string;
  longest: number;
  /** More than a line is expected. */
  long?: boolean;
  onChange: (text: string) => void;
};

export function Field({ label, hint, value, longest, long = false, onChange }: FieldProps) {
  const { mode, colors } = useTheme();
  return (
    <>
      <Txt variant="small" color="muted" style={styles.label}>
        {label}
      </Txt>
      <TextInput
        multiline={long}
        defaultValue={value}
        maxLength={longest}
        accessibilityLabel={label}
        placeholder={hint}
        placeholderTextColor={colors.muted}
        selectionColor={colors.muted}
        cursorColor={colors.ink}
        keyboardAppearance={mode}
        onChangeText={onChange}
        maxFontSizeMultiplier={1.3}
        style={[
          typography.body,
          styles.field,
          long && styles.long,
          { color: colors.ink, backgroundColor: colors.soft },
        ]}
      />
    </>
  );
}

const styles = StyleSheet.create({
  label: { paddingHorizontal: 10, paddingTop: 18, paddingBottom: 8 },
  field: {
    height: 56,
    lineHeight: undefined,
    paddingVertical: 0,
    paddingHorizontal: 18,
    borderRadius: radius.inner,
    outlineWidth: 0,
  },
  long: { height: undefined, minHeight: 104, paddingVertical: 14, textAlignVertical: "top" },
});
