/** An agent's text: every piece of it has a look of its own here, in the app's own hand. */
import type { Token, Tokens } from "marked";
import { memo, use, type ReactNode } from "react";
import { useTranslation } from "react-i18next";
import { StyleSheet, View } from "react-native";

import { radius, spacing } from "@/shared/theme/tokens";
import { useTheme } from "@/shared/theme/useTheme";

import { Icon, type IconName } from "../Icon";
import { accentRoom, Txt } from "../Txt";
import { CodeBlock } from "./CodeBlock";
import { DrawPicture, Ground, WordSize } from "./draw";
import { Inline } from "./Inline";
import { isWeb } from "./link";
import { List } from "./List";
import { INSET } from "./Panel";
import { noteOf, plainMark, plainText, read, wordsOf, type NoteKind } from "./read";
import { Table } from "./Table";

const NOTE_ICON: Record<NoteKind, IconName> = {
  ...{ note: "pin", tip: "zap", important: "shield", warning: "hand", caution: "failed" },
};

export function Markdown({ text, small = false }: { text: string; small?: boolean }) {
  const { tokens, links } = read(text);
  return (
    <WordSize value={small ? "small" : "body"}>
      <View style={small ? styles.close : styles.blocks}>
        <Blocks tokens={tokens} links={links} />
      </View>
    </WordSize>
  );
}

type BlocksProps = {
  tokens: Token[];
  /** Where the links go whose address stands elsewhere in the text (`[site][1]`). */
  links: string;
  depth?: number;
};

function Blocks({ tokens, links, depth = 0 }: BlocksProps): ReactNode {
  return tokens.map((token, index) => (
    <Block key={index} token={token} links={links} first={index === 0} depth={depth} />
  ));
}

type BlockProps = { token: Token; links: string; first: boolean; depth: number };

/**
 * An answer is read anew with every word that comes, but only its last block is another one.
 * The rest stays as it was drawn, unless the address of a link in it came later.
 */
const isSame = (before: BlockProps, now: BlockProps): boolean =>
  before.token.raw === now.token.raw &&
  before.token.type === now.token.type &&
  before.links === now.links &&
  before.first === now.first &&
  before.depth === now.depth;

const Block = memo(function Block({ token, links, first, depth }: BlockProps): ReactNode {
  const { colors } = useTheme();
  switch (token.type) {
    case "space":
    case "checkbox":
    case "def":
      return null;
    case "heading": {
      const { depth: level } = token as Tokens.Heading;
      return (
        <Txt
          variant={level <= 2 ? "heading" : "label"}
          color={level > 3 ? "muted" : "ink"}
          accessibilityRole="header"
          selectable
          style={first ? null : level <= 2 ? styles.chapter : styles.part}
        >
          {accentRoom(wordsOf(token.tokens))}
          <Inline tokens={token.tokens} />
        </Txt>
      );
    }
    case "hr":
      return (
        <View style={styles.rest}>
          {[0, 1, 2].map((dot) => (
            <View key={dot} style={[styles.dot, { backgroundColor: colors.line }]} />
          ))}
        </View>
      );
    case "code": {
      const { text, lang } = token as Tokens.Code;
      return <CodeBlock code={text} info={lang} />;
    }
    case "formula":
      return (
        <View style={[styles.formula, { backgroundColor: colors.soft }]}>
          <Txt selectable style={styles.formulaWords}>
            {(token as Tokens.Generic).text}
          </Txt>
        </View>
      );
    case "blockquote":
      return <Quote quote={token as Tokens.Blockquote} links={links} depth={depth} />;
    case "list":
      return (
        <List
          list={token as Tokens.List}
          links={links}
          depth={depth}
          draw={(tokens) => <Blocks tokens={tokens} links={links} depth={depth + 1} />}
        />
      );
    case "table":
      return <Table table={token as Tokens.Table} />;
    case "html":
      return plainMark(token.raw).trim() ? <Txt selectable>{token.raw.trim()}</Txt> : null;
    default:
      return <Words tokens={"tokens" in token && token.tokens ? token.tokens : [token]} />;
  }
}, isSame);

const pictureIn = (token: Token): Tokens.Image | null =>
  token.type === "image"
    ? (token as Tokens.Image)
    : token.type === "link" && token.tokens?.length === 1
      ? pictureIn(token.tokens[0])
      : null;

/** A paragraph. A picture in it stands on its own, between the words before and after it. */
function Words({ tokens }: { tokens: Token[] }): ReactNode {
  const draw = use(DrawPicture);
  const size = use(WordSize);
  const parts: (Token[] | Tokens.Image)[] = [];
  for (const token of tokens) {
    const picture = draw && pictureIn(token);
    const last = parts.at(-1);
    if (picture && isWeb(picture.href)) parts.push(picture);
    else if (Array.isArray(last)) last.push(token);
    else parts.push([token]);
  }
  return parts.map((part, index) =>
    Array.isArray(part) ? (
      part.some(({ raw }) => raw.trim()) ? (
        <Txt key={index} variant={size} selectable>
          {accentRoom(wordsOf(part))}
          <Inline tokens={part} />
        </Txt>
      ) : null
    ) : (
      <View key={index}>{draw?.({ url: part.href, about: plainText(part.text) })}</View>
    ),
  );
}

/** Somebody's words, or something to notice. */
type QuoteProps = { quote: Tokens.Blockquote; links: string; depth: number };

function Quote({ quote, links, depth }: QuoteProps) {
  const { t } = useTranslation();
  const { colors } = useTheme();
  const note = noteOf(quote);
  if (note)
    return (
      <View style={[styles.note, { backgroundColor: colors.soft }]}>
        <View style={styles.noteHead}>
          <Icon name={NOTE_ICON[note.kind]} size={17} color={colors.ink} />
          <Txt variant="label">{t(`markdown.${note.kind}`)}</Txt>
        </View>
        <Ground value="soft">
          <Blocks tokens={note.tokens} links={links} depth={depth} />
        </Ground>
      </View>
    );
  return (
    <View style={styles.quote}>
      <View style={[styles.bar, { backgroundColor: colors.ink }]} />
      <View style={styles.quoted}>
        <Blocks tokens={quote.tokens} links={links} depth={depth} />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  blocks: { gap: spacing.md },
  close: { gap: spacing.sm },
  chapter: { marginTop: spacing.md },
  part: { marginTop: spacing.xs },
  rest: {
    flexDirection: "row",
    justifyContent: "center",
    gap: spacing.sm,
    paddingVertical: spacing.sm,
  },
  dot: { width: 5, height: 5, borderRadius: 2.5 },
  formula: { borderRadius: radius.inner, padding: INSET },
  formulaWords: { textAlign: "center", fontStyle: "italic" },
  quote: { flexDirection: "row", gap: spacing.md + 2 },
  bar: { width: 3, borderRadius: 1.5 },
  quoted: { flex: 1, gap: spacing.sm },
  note: { borderRadius: radius.inner, padding: INSET, gap: spacing.sm },
  noteHead: { flexDirection: "row", alignItems: "center", gap: spacing.sm },
});
