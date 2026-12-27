/** Two halves of one list, one of them in front. */
import { Pressable, StyleSheet, View } from "react-native";

import { radius, TOUCH } from "@/shared/theme/tokens";
import { useTheme } from "@/shared/theme/useTheme";
import { Txt } from "@/shared/ui/Txt";

type TabsProps<T extends string> = {
  value: T;
  options: { id: T; label: string }[];
  onChange: (id: T) => void;
};

export function Tabs<T extends string>({ value, options, onChange }: TabsProps<T>) {
  const { colors } = useTheme();
  return (
    <View accessibilityRole="tablist" style={[styles.row, { backgroundColor: colors.soft }]}>
      {options.map(({ id, label }) => {
        const front = id === value;
        return (
          <Pressable
            key={id}
            accessibilityRole="tab"
            accessibilityState={{ selected: front }}
            onPress={() => onChange(id)}
            style={({ pressed }) => [
              styles.tab,
              front && { backgroundColor: colors.ink },
              { opacity: pressed && !front ? 0.5 : 1 },
            ]}
          >
            <Txt variant="small" color={front ? "onInk" : "muted"} numberOfLines={1}>
              {label}
            </Txt>
          </Pressable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: "row", padding: 4, marginTop: 12, borderRadius: radius.inner },
  tab: {
    flex: 1,
    minHeight: TOUCH - 4,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 10,
    borderRadius: radius.inner - 4,
  },
});
