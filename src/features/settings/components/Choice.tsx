/** One of a few options, all of them in sight. On a narrow phone the options go below the label. */
import { Pressable, StyleSheet, View } from "react-native";

import { fonts } from "@/shared/theme/tokens";
import { useTheme } from "@/shared/theme/useTheme";
import { Txt } from "@/shared/ui/Txt";

type ChoiceProps<T extends string> = {
  label: string;
  value: T;
  options: readonly { id: T; label: string }[];
  onChange: (id: T) => void;
};

export function Choice<T extends string>({ label, value, options, onChange }: ChoiceProps<T>) {
  const { colors } = useTheme();
  return (
    <View accessibilityRole="radiogroup" accessibilityLabel={label} style={styles.row}>
      <Txt>{label}</Txt>
      <View style={[styles.options, { backgroundColor: colors.background }]}>
        {options.map((option) => {
          const chosen = option.id === value;
          return (
            <Pressable
              key={option.id}
              accessibilityRole="radio"
              accessibilityState={{ checked: chosen }}
              hitSlop={{ top: 7, bottom: 7 }}
              onPress={() => onChange(option.id)}
              style={[styles.option, chosen && { backgroundColor: colors.ink }]}
            >
              <Txt variant="small" color={chosen ? "onInk" : "ink"} style={styles.word}>
                {option.label}
              </Txt>
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: "row",
    flexWrap: "wrap",
    alignItems: "center",
    justifyContent: "space-between",
    columnGap: 12,
    rowGap: 4,
    minHeight: 56,
    paddingVertical: 7,
  },
  options: { flexDirection: "row", padding: 3, borderRadius: 21 },
  option: { minHeight: 36, justifyContent: "center", paddingHorizontal: 12, borderRadius: 18 },
  word: { fontFamily: fonts.medium },
});
