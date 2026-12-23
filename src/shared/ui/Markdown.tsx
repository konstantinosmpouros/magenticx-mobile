/**
 * An agent's text: headings, paragraphs, lists, quotes, code and tables.
 *
 * `marked` only reads the text into tokens. Nothing is ever turned into HTML, so
 * an answer cannot carry markup of its own.
 */
import { marked, type Token, type Tokens } from "marked";
import { createContext, use, type ReactNode } from "react";
import { Linking, ScrollView, StyleSheet, Text, View } from "react-native";

import { fonts, radius, spacing, typography } from "@/shared/theme/tokens";
import { useTheme } from "@/shared/theme/useTheme";

import { Found } from "./Found";
import { Txt } from "./Txt";

/** Only web addresses open: an answer must not reach another app through its own link. */
export const openLink = (href: string) => {
  if (/^https?:\/\//i.test(href)) void Linking.openURL(href);
};

/** The scheme of a link that names sources of the answer, instead of a place on the web. */
export const SOURCE = "source:";
/** Told which sources were touched. Without it they are only named. */
export const OnSource = createContext<((ids: string[]) => void) | null>(null);

/** Where a sentence comes from: the site's name, quiet, after it. */
function Cited({ ids, children }: { ids: string[]; children: ReactNode }) {
  const { colors } = useTheme();
  const show = use(OnSource);
  return (
    <Text
      accessibilityRole="link"
      onPress={() => show?.(ids)}
      style={[styles.cited, { color: colors.muted, backgroundColor: colors.soft }]}
    >
      {"\u00a0"}
      {children}
      {"\u00a0"}
    </Text>
  );
}

function Inline({ tokens }: { tokens: Token[] | undefined }): ReactNode {
  const { colors } = useTheme();
  return tokens?.map((token, index) => {
    switch (token.type) {
      case "strong":
        return (
          <Text key={index} style={styles.strong}>
            <Inline tokens={token.tokens} />
          </Text>
        );
      case "em":
        return (
          <Text key={index} style={styles.em}>
            <Inline tokens={token.tokens} />
          </Text>
        );
      case "del":
        return (
          <Text key={index} style={styles.del}>
            <Inline tokens={token.tokens} />
          </Text>
        );
      case "codespan":
        return (
          <Text key={index} style={{ backgroundColor: colors.soft }}>
            <Found>{(token as Tokens.Codespan).text}</Found>
          </Text>
        );
      case "link": {
        const { href } = token as Tokens.Link;
        if (href.startsWith(SOURCE))
          return (
            <Cited key={index} ids={href.slice(SOURCE.length).split(",")}>
              <Inline tokens={token.tokens} />
            </Cited>
          );
        return (
          <Text
            key={index}
            accessibilityRole="link"
            onPress={() => openLink(href)}
            style={styles.link}
          >
            <Inline tokens={token.tokens} />
          </Text>
        );
      }
      case "br":
        return "\n";
      default:
        return "tokens" in token && token.tokens ? (
          <Inline key={index} tokens={token.tokens} />
        ) : (
          <Found key={index}>{"text" in token ? String(token.text) : token.raw}</Found>
        );
    }
  });
}

function Block({ token }: { token: Token }): ReactNode {
  const { colors } = useTheme();
  switch (token.type) {
    case "space":
      return null;
    case "heading":
      return (
        <Txt
          variant={(token as Tokens.Heading).depth <= 2 ? "heading" : "label"}
          accessibilityRole="header"
        >
          <Inline tokens={token.tokens} />
        </Txt>
      );
    case "hr":
      return <View style={[styles.rule, { backgroundColor: colors.line }]} />;
    case "code":
      return (
        <ScrollView horizontal style={[styles.code, { backgroundColor: colors.soft }]}>
          <Text selectable style={[styles.codeText, { color: colors.ink }]}>
            <Found>{(token as Tokens.Code).text}</Found>
          </Text>
        </ScrollView>
      );
    case "blockquote":
      return (
        <View style={[styles.quote, { borderLeftColor: colors.line }]}>
          <Blocks tokens={token.tokens ?? []} />
        </View>
      );
    case "list": {
      const list = token as Tokens.List;
      return (
        <View style={styles.list}>
          {list.items.map((item, index) => (
            <View key={index} style={styles.item}>
              <Txt color="muted">{list.ordered ? `${Number(list.start || 1) + index}.` : "•"}</Txt>
              <View style={styles.itemText}>
                <Blocks tokens={item.tokens} />
              </View>
            </View>
          ))}
        </View>
      );
    }
    case "table": {
      const table = token as Tokens.Table;
      return (
        <ScrollView horizontal showsHorizontalScrollIndicator={false}>
          <View>
            {[table.header, ...table.rows].map((row, index) => (
              <View key={index} style={[styles.row, { borderBottomColor: colors.line }]}>
                {row.map((cell, column) => (
                  <Txt
                    key={column}
                    variant="small"
                    style={[styles.cell, index === 0 && styles.strong]}
                  >
                    <Inline tokens={cell.tokens} />
                  </Txt>
                ))}
              </View>
            ))}
          </View>
        </ScrollView>
      );
    }
    default:
      return (
        <Txt selectable>
          <Inline tokens={"tokens" in token && token.tokens ? token.tokens : [token]} />
        </Txt>
      );
  }
}

function Blocks({ tokens }: { tokens: Token[] }): ReactNode {
  return tokens.map((token, index) => <Block key={index} token={token} />);
}

export function Markdown({ text }: { text: string }) {
  return (
    <View style={styles.blocks}>
      <Blocks tokens={marked.lexer(text)} />
    </View>
  );
}

const styles = StyleSheet.create({
  blocks: { gap: spacing.md },
  strong: { fontFamily: fonts.medium },
  em: { fontStyle: "italic" },
  del: { textDecorationLine: "line-through" },
  cited: { fontSize: typography.small.fontSize },
  link: { textDecorationLine: "underline" },
  rule: { height: StyleSheet.hairlineWidth, marginVertical: spacing.sm },
  code: { borderRadius: radius.inner },
  codeText: {
    fontFamily: fonts.mono,
    fontSize: typography.small.fontSize,
    lineHeight: 20,
    padding: spacing.md,
  },
  quote: { borderLeftWidth: 3, paddingLeft: spacing.md, gap: spacing.sm },
  list: { gap: spacing.sm },
  item: { flexDirection: "row", gap: spacing.sm },
  itemText: { flex: 1, gap: spacing.sm },
  row: { flexDirection: "row", borderBottomWidth: StyleSheet.hairlineWidth },
  cell: { width: 140, paddingVertical: spacing.sm, paddingRight: spacing.md },
});
