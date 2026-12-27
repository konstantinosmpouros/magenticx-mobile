/** One of a few options. The line says which one it is now, and opens in place to show the others. */
import { useEffect, useState } from "react";
import { Pressable, StyleSheet, View } from "react-native";
import Animated, {
  FadeIn,
  useAnimatedStyle,
  useSharedValue,
  withTiming,
} from "react-native-reanimated";

import { TOUCH } from "@/shared/theme/tokens";
import { useTheme } from "@/shared/theme/useTheme";
import { Icon, type IconName } from "@/shared/ui/Icon";
import { Txt } from "@/shared/ui/Txt";
import { degrees } from "@/shared/ui/degrees";

import { Row, WORDS_AT } from "./Row";

type ChoiceProps<T extends string> = {
  icon: IconName;
  label: string;
  /** Said under the label, in place of the option's own name at the end. */
  line?: string;
  value: T;
  options: readonly { id: T; label: string; line?: string; short?: string }[];
  onChange: (id: T) => void;
};

export function Choice<T extends string>({
  icon,
  label,
  line,
  value,
  options,
  onChange,
}: ChoiceProps<T>) {
  const { colors } = useTheme();
  const [open, setOpen] = useState(false);
  const turned = useSharedValue(0);
  useEffect(() => {
    turned.set(withTiming(open ? 1 : 0, { duration: 200 }));
  }, [open, turned]);
  const arrow = useAnimatedStyle(() => ({
    transform: [{ rotate: degrees(turned.get() * 180) }],
  }));
  const chosen = options.find((option) => option.id === value);
  const now = chosen?.short ?? chosen?.label;
  return (
    <View>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={label}
        accessibilityValue={{ text: line ?? now }}
        accessibilityState={{ expanded: open }}
        onPress={() => setOpen(!open)}
        style={({ pressed }) => ({ opacity: pressed ? 0.6 : 1 })}
      >
        <Row icon={icon} label={label} line={line}>
          <View style={styles.now}>
            {line === undefined ? <Txt color="muted">{now}</Txt> : null}
            <Animated.View style={arrow}>
              <Icon name="chevron" size={18} color={colors.muted} />
            </Animated.View>
          </View>
        </Row>
      </Pressable>
      {open ? (
        <Animated.View
          entering={FadeIn.duration(200)}
          accessibilityRole="radiogroup"
          accessibilityLabel={label}
          style={styles.options}
        >
          {options.map((option) => {
            const chosen = option.id === value;
            return (
              <Pressable
                key={option.id}
                accessibilityRole="radio"
                accessibilityState={{ checked: chosen }}
                onPress={() => {
                  onChange(option.id);
                  setOpen(false);
                }}
                style={({ pressed }) => [styles.option, { opacity: pressed ? 0.6 : 1 }]}
              >
                <View style={styles.words}>
                  <Txt variant={chosen ? "label" : "body"} color={chosen ? "ink" : "muted"}>
                    {option.label}
                  </Txt>
                  {option.line ? (
                    <Txt variant="small" color="muted">
                      {option.line}
                    </Txt>
                  ) : null}
                </View>
                {chosen ? <Icon name="check" size={18} color={colors.ink} /> : null}
              </Pressable>
            );
          })}
        </Animated.View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  now: { flexDirection: "row", alignItems: "center", gap: 6 },
  options: { paddingLeft: WORDS_AT, paddingBottom: 8 },
  option: {
    minHeight: TOUCH,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 12,
    paddingVertical: 5,
  },
  words: { flex: 1 },
});
