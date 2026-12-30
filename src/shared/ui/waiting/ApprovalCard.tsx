/** Something an agent wants to do and may not without a yes: the loudest thing on the screen. */
import { useTranslation } from "react-i18next";
import { Pressable, StyleSheet, View } from "react-native";

import { approvalHeadline } from "@/core";
import { radius } from "@/shared/theme/tokens";
import { useTheme } from "@/shared/theme/useTheme";
import { ServerMark } from "@/shared/ui/ServerMark";
import { Txt } from "@/shared/ui/Txt";
import type { ApprovalRequest } from "@/shared/workspace";

import { dotted, useRequest, useWhere } from "./texts";

type ApprovalCardProps = {
  request: ApprovalRequest;
  onPress: () => void;
  /** Say whose it is: away from its own conversation nobody knows. */
  named?: boolean;
};

export function ApprovalCard({ request, onPress, named = false }: ApprovalCardProps) {
  const { t } = useTranslation();
  const { colors } = useTheme();
  const { agent, title } = useWhere(request);
  const asks = useRequest(request.content);
  const ask = approvalHeadline(asks);
  const site = asks[0]?.site;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${agent}: ${ask}`}
      accessibilityHint={t("approval.open")}
      onPress={onPress}
      style={({ pressed }) => [
        styles.card,
        { backgroundColor: colors.ink, transform: [{ scale: pressed ? 0.985 : 1 }] },
      ]}
    >
      <View style={styles.who}>
        <Txt variant="small" color="onInk">
          {named ? agent : t("approval.waits")}
        </Txt>
        {named || request.task ? (
          <Txt variant="small" color="onInk" numberOfLines={1} style={styles.title}>
            {named ? title : agent}
          </Txt>
        ) : null}
      </View>
      <View style={styles.ask}>
        {site ? <ServerMark site={site} size={28} /> : null}
        <Txt variant="heading" color="onInk" numberOfLines={4} style={styles.words}>
          {dotted(ask)}
        </Txt>
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  card: { borderRadius: radius.card, paddingVertical: 20, paddingHorizontal: 22, gap: 14 },
  who: { flexDirection: "row", justifyContent: "space-between", gap: 14 },
  title: { flexShrink: 1, opacity: 0.7 },
  ask: { flexDirection: "row", gap: 12 },
  words: { flex: 1 },
});
