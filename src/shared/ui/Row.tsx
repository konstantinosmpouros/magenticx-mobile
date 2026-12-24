/** A line that says how something stands: an icon, what it is about, and how it stands now at the end. */
import type { ReactElement, ReactNode } from "react";
import { StyleSheet, View } from "react-native";

import { useTheme } from "@/shared/theme/useTheme";
import { Icon, type IconName } from "@/shared/ui/Icon";
import { Txt } from "@/shared/ui/Txt";

/** Where the words start, for what opens under a line. */
export const WORDS_AT = 36;

type RowProps = {
  /** One of the app's icons, or a mark with its own colours. */
  icon: IconName | ReactElement;
  label: string;
  line?: string;
  children?: ReactNode;
};

export function Row({ icon, label, line, children }: RowProps) {
  const { colors } = useTheme();
  return (
    <View style={styles.row}>
      {typeof icon === "string" ? <Icon name={icon} color={colors.ink} /> : icon}
      <View style={styles.words}>
        <Txt>{label}</Txt>
        {line ? (
          <Txt variant="small" color="muted">
            {line}
          </Txt>
        ) : null}
      </View>
      {children}
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: "row", alignItems: "center", gap: 14, minHeight: 56, paddingVertical: 8 },
  words: { flex: 1 },
});
