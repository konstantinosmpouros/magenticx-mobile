/** The controls at the two ends of a screen's top. */
import type { ReactNode, Ref } from "react";
import { useTranslation } from "react-i18next";
import { Pressable, StyleSheet, View, type ViewInstance } from "react-native";

import { useTheme } from "@/shared/theme/useTheme";
import { usePanels } from "@/shared/ui/panels";
import { useWorkspace } from "@/shared/workspace";

import { Icon, type IconName } from "./Icon";

export const BAR_BUTTON = 48;

type BarButtonProps = {
  icon: IconName;
  label: string;
  onPress: () => void;
  disabled?: boolean;
  ref?: Ref<ViewInstance>;
  children?: ReactNode;
};

export function BarButton({ icon, label, onPress, disabled, ref, children }: BarButtonProps) {
  const { colors } = useTheme();
  return (
    <Pressable
      ref={ref}
      accessibilityRole="button"
      accessibilityLabel={label}
      disabled={disabled}
      onPress={onPress}
      style={({ pressed }) => [styles.button, { opacity: disabled ? 0.3 : pressed ? 0.5 : 1 }]}
    >
      <Icon name={icon} color={colors.ink} />
      {children}
    </Pressable>
  );
}

/** Past conversations, with a dot while one of them is unread. */
export function MenuButton() {
  const { t } = useTranslation();
  const { colors } = useTheme();
  const unread = useWorkspace((work) => work.recent.some((item) => item.unread && !item.running));
  const openMenu = usePanels((panels) => panels.openMenu);
  return (
    <BarButton
      icon="menu"
      label={unread ? `${t("chats.title")}, ${t("chats.someUnread")}` : t("chats.title")}
      onPress={openMenu}
    >
      {unread ? (
        <View
          style={[styles.dot, { backgroundColor: colors.ink, borderColor: colors.background }]}
        />
      ) : null}
    </BarButton>
  );
}

const styles = StyleSheet.create({
  button: {
    width: BAR_BUTTON,
    height: BAR_BUTTON,
    alignItems: "center",
    justifyContent: "center",
  },
  dot: {
    position: "absolute",
    top: 9,
    right: 7,
    width: 13,
    height: 13,
    borderRadius: 7,
    borderWidth: 2,
  },
});
