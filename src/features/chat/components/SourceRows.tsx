/** Pages of the web, one under the other. A tap opens the page itself. */
import { Pressable, StyleSheet, View } from "react-native";

import { citationHostname, plainSnippet, type CitationSource } from "@/core";
import { radius } from "@/shared/theme/tokens";
import { useTheme } from "@/shared/theme/useTheme";
import { Icon } from "@/shared/ui/Icon";
import { openLink } from "@/shared/ui/markdown";
import { Txt } from "@/shared/ui/Txt";

import { SiteMark } from "@/shared/ui/SiteMark";

export function SourceRows({ sources }: { sources: CitationSource[] }) {
  const { colors } = useTheme();
  return (
    <View>
      {sources.map(({ id, url, title, snippet }) => (
        <Pressable
          key={id}
          accessibilityRole="link"
          onPress={() => openLink(url)}
          style={({ pressed }) => [
            styles.row,
            { backgroundColor: pressed ? colors.soft : undefined },
          ]}
        >
          <SiteMark url={url} />
          <View style={styles.words}>
            <Txt variant="label" numberOfLines={2}>
              {title || citationHostname(url)}
            </Txt>
            <Txt variant="small" color="muted" numberOfLines={1}>
              {citationHostname(url)}
            </Txt>
            {snippet ? (
              <Txt variant="small" color="muted" numberOfLines={2}>
                {plainSnippet(snippet)}
              </Txt>
            ) : null}
          </View>
          <Icon name="outside" size={16} color={colors.muted} />
        </Pressable>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: "row",
    gap: 14,
    paddingVertical: 12,
    paddingHorizontal: 10,
    marginHorizontal: -10,
    borderRadius: radius.inner,
  },
  words: { flex: 1, gap: 2 },
});
