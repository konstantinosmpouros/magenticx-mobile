/** Something an agent wants to do and may not without a yes: the loudest thing on the screen. */
import { useTranslation } from "react-i18next";
import { Pressable, StyleSheet, View } from "react-native";

import { radius } from "@/shared/theme/tokens";
import { useTheme } from "@/shared/theme/useTheme";
import { Icon } from "@/shared/ui/Icon";
import { Txt } from "@/shared/ui/Txt";
import type { ApprovalRequest } from "@/shared/workspace";

export function ApprovalCard({
  request,
  onPress,
}: {
  request: ApprovalRequest;
  onPress: () => void;
}) {
  const { t } = useTranslation();
  const { colors } = useTheme();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${request.agent}: ${request.ask}`}
      accessibilityHint={t("approval.open")}
      onPress={onPress}
      style={({ pressed }) => [
        styles.card,
        { backgroundColor: colors.ink, transform: [{ scale: pressed ? 0.985 : 1 }] },
      ]}
    >
      <View style={styles.who}>
        <Txt variant="small" color="onInk">
          {request.agent}
        </Txt>
        <Txt variant="small" color="onInk" style={styles.quiet}>
          {request.ago}
        </Txt>
      </View>
      <Txt variant="heading" color="onInk" style={styles.ask}>
        {request.ask}
      </Txt>
      {request.file ? (
        <View style={styles.file}>
          <Icon name="file" size={20} color={colors.onInk} />
          <Txt variant="small" color="onInk">
            {request.file}
          </Txt>
        </View>
      ) : null}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  card: { borderRadius: radius.card, paddingVertical: 20, paddingHorizontal: 22 },
  who: { flexDirection: "row", justifyContent: "space-between" },
  quiet: { opacity: 0.7 },
  ask: { marginTop: 18, marginBottom: 16 },
  file: { flexDirection: "row", alignItems: "center", gap: 8, opacity: 0.85 },
});
