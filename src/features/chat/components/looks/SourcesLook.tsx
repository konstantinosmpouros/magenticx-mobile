/** The pages an answer stands on. A tap opens the page itself. */
import { use } from "react";
import { useTranslation } from "react-i18next";
import { Pressable, StyleSheet, View } from "react-native";

import { citationHostname, plainSnippet, type CitationSource } from "@/core";
import { useTheme } from "@/shared/theme/useTheme";
import { radius } from "@/shared/theme/tokens";
import { Icon } from "@/shared/ui/Icon";
import { openLink } from "@/shared/ui/markdown";
import { Txt } from "@/shared/ui/Txt";
import type { AgentMessage } from "@/shared/workspace";

import { Sources } from "../../hooks/useSources";
import { SiteMark } from "../SiteMark";
import { sourcesOf } from "../SourcesLine";
import { Part, Parts } from "./Part";

export function SourcesLook({ message, ids }: { message?: AgentMessage; ids?: string[] }) {
  const { t } = useTranslation();
  const registry = use(Sources);
  const { cited, more } = ids
    ? { cited: ids.flatMap((id) => registry.get(id) ?? []), more: [] }
    : message
      ? sourcesOf(message, registry)
      : { cited: [], more: [] };
  return (
    <Parts>
      {cited.length > 0 ? <List sources={cited} /> : null}
      {more.length > 0 ? (
        <Part title={cited.length > 0 ? t("sources.more") : undefined}>
          <List sources={more} />
        </Part>
      ) : null}
    </Parts>
  );
}

function List({ sources }: { sources: CitationSource[] }) {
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
