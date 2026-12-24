/** The mask beside a name: what is said here stays out of every list. */
import { useTranslation } from "react-i18next";
import { View } from "react-native";

import { useTheme } from "@/shared/theme/useTheme";
import { Icon } from "@/shared/ui/Icon";

export function PrivateMark({ size = 20 }: { size?: number }) {
  const { t } = useTranslation();
  const { colors } = useTheme();
  return (
    <View accessible accessibilityRole="image" accessibilityLabel={t("private.title")}>
      <Icon name="private" size={size} color={colors.ink} />
    </View>
  );
}
