/** A line that says how something stands: an icon, what it is about, and how it stands now at the end. */
import type { ReactElement, ReactNode } from "react";
import { StyleSheet, View } from "react-native";

import { useTheme } from "@/shared/theme/useTheme";
import { Icon, type IconName } from "@/shared/ui/Icon";
import { Txt } from "@/shared/ui/Txt";

/** Where the words start, for what opens under a line. */
export const WORDS_AT = 36;

type RowProps = {
  /** One of the app's icons, or a mark with its own colours. A plain fact has none. */
  icon?: IconName | ReactElement;
  label: string;
  line?: string;
  /** Over: it is still told, but nothing can be done with it. */
  faint?: boolean;
  children?: ReactNode;
};

export function Row({ icon, label, line, faint = false, children }: RowProps) {
  const { colors } = useTheme();
  return (
    <View style={styles.row}>
      {typeof icon === "string" ? <Icon name={icon} color={colors.ink} /> : icon}
      <View style={styles.words}>
        <Txt color={faint ? "muted" : "ink"}>{label}</Txt>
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
