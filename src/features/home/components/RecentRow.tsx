/** A past conversation. One with something new in it is heavier. */
import { useTranslation } from "react-i18next";
import { Pressable, StyleSheet, View } from "react-native";

import { fonts } from "@/shared/theme/tokens";
import { Txt } from "@/shared/ui/Txt";
import type { ConversationSummary } from "@/shared/workspace";

export function RecentRow({ item, onPress }: { item: ConversationSummary; onPress: () => void }) {
  const { t } = useTranslation();
  const news = item.unread ? `, ${t("home.unread")}` : "";
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${item.title}, ${item.agent}, ${item.when}${news}`}
      onPress={onPress}
      style={({ pressed }) => [styles.row, { opacity: pressed ? 0.5 : 1 }]}
    >
      <View style={styles.words}>
        <Txt style={item.unread ? styles.unread : undefined}>{item.title}</Txt>
        <Txt variant="small" color="muted">
          {item.agent}
        </Txt>
      </View>
      <Txt variant="small" color="muted" style={styles.when}>
        {item.when}
      </Txt>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: "row", gap: 14, paddingVertical: 9 },
  words: { flex: 1 },
  unread: { fontFamily: fonts.medium },
  when: { paddingTop: 4 },
});
