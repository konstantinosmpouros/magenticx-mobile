/** The top of home, voice and avatar: past conversations, and what waits for the person. */
import type { ReactNode } from "react";
import { useTranslation } from "react-i18next";
import { StyleSheet, View } from "react-native";

import { fonts, TOUCH } from "@/shared/theme/tokens";
import { useTheme } from "@/shared/theme/useTheme";
import { Arrives } from "@/shared/ui/arrival";
import { BarButton, MenuButton } from "@/shared/ui/BarButton";
import { usePanels } from "@/shared/ui/panels";
import { Txt } from "@/shared/ui/Txt";
import { useWorkspace } from "@/shared/workspace";

/** From here a control is out of sight, past the edge beside it. */
const EDGE = 72;

/** `children`: controls of this screen alone, beside the bell. */
export function TopBar({ children }: { children?: ReactNode }) {
  const { t } = useTranslation();
  const { colors } = useTheme();
  const waiting = useWorkspace((work) => work.waiting.length);
  const openSheet = usePanels((panels) => panels.openSheet);
  return (
    <View style={styles.bar}>
      <Arrives from={{ x: -EDGE }}>
        <MenuButton />
      </Arrives>
      <View style={styles.space} />
      <Arrives from={{ x: 2 * EDGE }}>{children}</Arrives>
      <Arrives from={{ x: 2 * EDGE }} delay={70}>
        <BarButton
          icon="bell"
          label={t("notifications.count", { number: waiting })}
          onPress={() => openSheet("notifications")}
        >
          {waiting > 0 ? (
            <View
              style={[
                styles.count,
                { backgroundColor: colors.ink, borderColor: colors.background },
              ]}
            >
              <Txt variant="small" color="onInk" maxFontSizeMultiplier={1} style={styles.number}>
                {waiting > 9 ? "9+" : waiting}
              </Txt>
            </View>
          ) : null}
        </BarButton>
      </Arrives>
    </View>
  );
}

const styles = StyleSheet.create({
  bar: {
    minHeight: TOUCH + 4,
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 8,
    paddingTop: 4,
  },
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
