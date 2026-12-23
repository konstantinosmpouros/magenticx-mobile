/** A named part of a panel. */
import type { ReactNode } from "react";
import { StyleSheet, View } from "react-native";

import { spacing } from "@/shared/theme/tokens";
import { Txt } from "@/shared/ui/Txt";

export function Part({ title, children }: { title?: string; children: ReactNode }) {
  return (
    <View style={styles.part}>
      {title ? (
        <Txt variant="label" accessibilityRole="header">
          {title}
        </Txt>
      ) : null}
      {children}
    </View>
  );
}

/** Around everything in a panel. */
export function Parts({ children }: { children: ReactNode }) {
  return <View style={styles.parts}>{children}</View>;
}

/** Lines that say what was done, the newest first. */
export function Log({ lines }: { lines: { ts: number; text: string }[] }) {
  return lines
    .slice(-MOST)
    .reverse()
    .map(({ ts, text }, index) => (
      <Txt key={`${ts}-${index}`} variant="small" color={index === 0 ? "ink" : "muted"}>
        {text}
      </Txt>
    ));
}
const MOST = 40;

const styles = StyleSheet.create({
  parts: { gap: spacing.lg, paddingHorizontal: 10, paddingBottom: spacing.md },
  part: { gap: spacing.sm },
});
