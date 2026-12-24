/** The top of home, voice and avatar: past conversations, and what waits for the person. */
import type { ReactNode } from "react";
import { useTranslation } from "react-i18next";
import { StyleSheet, View } from "react-native";

import { fonts } from "@/shared/theme/tokens";
import { useTheme } from "@/shared/theme/useTheme";
import { BarButton, MenuButton } from "@/shared/ui/BarButton";
import { usePanels } from "@/shared/ui/panels";
import { Txt } from "@/shared/ui/Txt";
import { useWorkspace } from "@/shared/workspace";

/** `children`: controls of this screen alone, beside the bell. */
export function TopBar({ children }: { children?: ReactNode }) {
  const { t } = useTranslation();
  const { colors } = useTheme();
  const waiting = useWorkspace((work) => work.waiting.length);
  const openSheet = usePanels((panels) => panels.openSheet);
  return (
    <View style={styles.bar}>
      <MenuButton />
      <View style={styles.space} />
      {children}
      <BarButton
        icon="bell"
        label={t("notifications.count", { number: waiting })}
        onPress={() => openSheet("notifications")}
      >
        {waiting > 0 ? (
          <View
            style={[styles.count, { backgroundColor: colors.ink, borderColor: colors.background }]}
          >
            <Txt variant="small" color="onInk" maxFontSizeMultiplier={1} style={styles.number}>
              {waiting > 9 ? "9+" : waiting}
            </Txt>
          </View>
        ) : null}
      </BarButton>
    </View>
  );
}

const styles = StyleSheet.create({
  bar: { flexDirection: "row", alignItems: "center", paddingHorizontal: 8, paddingTop: 4 },
  space: { flex: 1 },
  count: {
    position: "absolute",
    top: 1,
    right: 0,
    minWidth: 24,
    height: 24,
    paddingHorizontal: 4,
    borderRadius: 12,
    borderWidth: 2,
    alignItems: "center",
    justifyContent: "center",
  },
  number: { fontFamily: fonts.medium },
});
