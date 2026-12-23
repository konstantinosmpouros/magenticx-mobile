/** What stands apart from the text to be taken as it is, code or a table: what it is, and a button that copies it. */
import type { ReactNode } from "react";
import { useTranslation } from "react-i18next";
import { Pressable, StyleSheet, View } from "react-native";

import { radius, TOUCH } from "@/shared/theme/tokens";
import { useTheme } from "@/shared/theme/useTheme";

import { Icon } from "../Icon";
import { Txt } from "../Txt";
import { Ground } from "./draw";
import { useCopy } from "./useCopy";

/** From the edge of the panel to its words. */
export const INSET = 18;
const HEAD = 40;

export function Panel({
  name,
  copies,
  children,
}: {
  name: string;
  copies: string;
  children: ReactNode;
}) {
  const { t } = useTranslation();
  const { colors } = useTheme();
  const copy = useCopy();
  return (
    <View style={[styles.panel, { backgroundColor: colors.soft }]}>
      <View style={styles.head}>
        <Txt variant="small" color="muted">
          {name}
        </Txt>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={t("markdown.copy")}
          hitSlop={{ top: 6, bottom: 2 }}
          onPress={() => copy(copies)}
          style={({ pressed }) => [styles.copy, { opacity: pressed ? 0.4 : 1 }]}
        >
          <Icon name="copy" size={17} color={colors.muted} />
        </Pressable>
      </View>
      <Ground value="soft">{children}</Ground>
    </View>
  );
}

const styles = StyleSheet.create({
  panel: { borderRadius: radius.inner, overflow: "hidden" },
  head: {
    height: HEAD,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingLeft: INSET,
  },
  copy: { width: TOUCH + 4, height: HEAD, alignItems: "center", justifyContent: "center" },
});
