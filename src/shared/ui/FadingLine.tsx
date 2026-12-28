/**
 * One line of small text that never wraps: what does not fit fades out at its right edge, without
 * dots. The fade is there only when the line really is cut, so one that fits keeps its last letters.
 */
import { use, useState } from "react";
import { StyleSheet, View } from "react-native";
import Svg, { Defs, LinearGradient, Rect, Stop } from "react-native-svg";

import { fonts, type ColorToken } from "@/shared/theme/tokens";
import { useTheme } from "@/shared/theme/useTheme";
import { Ground } from "@/shared/ui/markdown";
import { accentRoom, Txt } from "@/shared/ui/Txt";

const FADE = 40;

/** A line breaks at a space, and would end long before the edge: without one to break at, it fills it. */
const unbroken = (text: string) => text.replace(/\s+/g, "\u00a0");

export type Piece = {
  text: string;
  /** Stands out from the rest of the line. */
  strong?: boolean;
  /** It leads somewhere of its own. */
  onPress?: () => void;
};

type FadingLineProps = { pieces: Piece[] | string; color?: ColorToken };

export function FadingLine({ pieces, color = "muted" }: FadingLineProps) {
  const { colors } = useTheme();
  const ground = colors[use(Ground)];
  const [cut, setCut] = useState(false);
  const all = (typeof pieces === "string" ? [{ text: pieces }] : pieces).map((piece) => ({
    ...piece,
    text: unbroken(piece.text),
  }));
  const whole = all.map(({ text }) => text).join("");
  // The narrow space that does not break: the line would end right behind the other one.
  const room = accentRoom(whole) && "\u202f";
  const { length } = room + whole;
  return (
    <View style={styles.line}>
      <Txt
        variant="small"
        color={color}
        numberOfLines={1}
        ellipsizeMode="clip"
        textBreakStrategy="simple"
        onTextLayout={({ nativeEvent: { lines } }) =>
          setCut(lines.length > 1 || (lines[0]?.text.length ?? length) < length)
        }
      >
        {room}
        {all.map(({ text, strong, onPress }, index) =>
          strong || onPress ? (
            <Txt
              key={index}
              variant="small"
              onPress={onPress}
              suppressHighlighting
              style={styles.strong}
            >
              {text}
            </Txt>
          ) : (
            text
          ),
        )}
      </Txt>
      {cut ? (
        <Svg width={FADE} height="100%" pointerEvents="none" style={styles.fade}>
          <Defs>
            <LinearGradient id="edge" x1="0" y1="0" x2="1" y2="0">
              <Stop offset="0" stopColor={ground} stopOpacity={0} />
              <Stop offset="1" stopColor={ground} stopOpacity={1} />
            </LinearGradient>
          </Defs>
          <Rect width={FADE} height="100%" fill="url(#edge)" />
        </Svg>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  line: { flexShrink: 1, overflow: "hidden" },
  strong: { fontFamily: fonts.medium },
  fade: { position: "absolute", top: 0, bottom: 0, right: 0 },
});
