/** What a guest can ask, over the text field: the demo knows the answer to these and to nothing else. */
import { Pressable, StyleSheet, View } from "react-native";

import { spacing, TOUCH } from "@/shared/theme/tokens";
import { useTheme } from "@/shared/theme/useTheme";
import { Arrives } from "@/shared/ui/arrival";
import { Txt } from "@/shared/ui/Txt";
import { useScreenSize } from "@/shared/ui/useScreenSize";

const GAP = spacing.sm;
export const asksHeight = (count: number): number => count * TOUCH + (count - 1) * GAP;

export function DemoAsks({ asks, onAsk }: { asks: string[]; onAsk: (ask: string) => void }) {
  const { colors } = useTheme();
  const { width } = useScreenSize();
  return (
    <View style={styles.asks}>
      {asks.map((ask, index) => (
        <Arrives key={ask} from={{ x: width }} delay={60 * index}>
          <Pressable
            accessibilityRole="button"
            onPress={() => onAsk(ask)}
            style={({ pressed }) => [
              styles.ask,
              { backgroundColor: colors.soft, opacity: pressed ? 0.6 : 1 },
            ]}
          >
            <Txt numberOfLines={1} maxFontSizeMultiplier={1.2}>
              {ask}
            </Txt>
          </Pressable>
        </Arrives>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  asks: { gap: GAP },
  ask: {
    height: TOUCH,
    justifyContent: "center",
    paddingHorizontal: spacing.gutter,
    borderRadius: TOUCH / 2,
  },
});
