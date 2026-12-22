/** The frame of every screen: the background, the safe area at the top, the room the dock needs below. */
import type { ReactNode, Ref } from "react";
import { ScrollView, StyleSheet, View, type ScrollViewInstance } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { spacing } from "@/shared/theme/tokens";
import { useTheme } from "@/shared/theme/useTheme";
import { DOCK_CLEARANCE } from "@/shared/ui/dock";

/** Free space a scrolling screen leaves at its end, so the last line clears the dock. */
export function useDockSpace(extra = 0): number {
  return useSafeAreaInsets().bottom + DOCK_CLEARANCE + spacing.lg + extra;
}

type ScreenProps = {
  children: ReactNode;
  /** Extra room above the dock, for a line that sits there. */
  above?: number;
  header?: ReactNode;
  scrollRef?: Ref<ScrollViewInstance>;
};

export function Screen({ children, above, header, scrollRef }: ScreenProps) {
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();
  const paddingBottom = useDockSpace(above);
  return (
    <View style={[styles.fill, { backgroundColor: colors.background, paddingTop: insets.top }]}>
      {header}
      <ScrollView
        ref={scrollRef}
        style={styles.fill}
        contentContainerStyle={[styles.content, { paddingBottom }]}
        showsVerticalScrollIndicator={false}
      >
        {children}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  content: { paddingHorizontal: spacing.gutter },
});
