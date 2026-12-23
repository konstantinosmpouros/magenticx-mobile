/** The words of a line, and what may stand among them. */
import type { Token, Tokens } from "marked";
import { use, type ReactNode } from "react";
import { StyleSheet, Text } from "react-native";

import { fonts } from "@/shared/theme/tokens";

import { Found } from "../Found";
import { CodeWord } from "./CodeWord";
import { DrawSource, SOURCE, type SourceProps } from "./draw";
import { openLink, shortAddress } from "./link";
import { plainMark, plainText, wordsOf } from "./read";

const Source = (source: SourceProps): ReactNode => use(DrawSource)(source);

/** `linked`: a tap anywhere in these words is the link's. */
type InlineProps = { tokens: Token[] | undefined; linked?: boolean };

export function Inline({ tokens, linked = false }: InlineProps): ReactNode {
  return tokens?.map((token, index) => {
    switch (token.type) {
      case "strong":
      case "em":
      case "del":
        return (
          <Text key={index} style={styles[token.type]}>
            <Inline tokens={token.tokens} linked={linked} />
          </Text>
        );
      case "codespan":
        return (
          <CodeWord key={index} bare={linked}>
            {(token as Tokens.Codespan).text}
          </CodeWord>
        );
      case "math":
        return (
          <Text key={index} style={styles.em}>
            {(token as Tokens.Generic).text}
          </Text>
        );
      case "link": {
        const { href, text } = token as Tokens.Link;
        if (href.startsWith(SOURCE))
          return <Source key={index} ids={href.slice(SOURCE.length).split(",")} name={text} />;
        return (
          <Text
            key={index}
            accessibilityRole="link"
            onPress={() => openLink(href)}
            style={styles.link}
          >
            {text === href ? shortAddress(href) : <Inline tokens={token.tokens} linked />}
          </Text>
        );
      }
      case "image":
        // One among words. A picture by itself is a block.
        return (
          <Text
            key={index}
            accessibilityRole="link"
            onPress={() => openLink((token as Tokens.Image).href)}
            style={styles.link}
          >
            {plainText((token as Tokens.Image).text) || shortAddress((token as Tokens.Image).href)}
          </Text>
        );
      case "br":
        return "\n";
      case "checkbox":
        return null;
      case "html":
        return <Found key={index}>{plainMark(token.raw)}</Found>;
      default:
        return "tokens" in token && token.tokens ? (
          <Inline key={index} tokens={token.tokens} linked={linked} />
        ) : (
          <Found key={index}>{wordsOf([token])}</Found>
        );
    }
  });
}

const styles = StyleSheet.create({
  strong: { fontFamily: fonts.medium },
  em: { fontStyle: "italic" },
  del: { textDecorationLine: "line-through" },
  link: { textDecorationLine: "underline" },
});
