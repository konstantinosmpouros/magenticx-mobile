/**
 * What the agent says beside the conversation, over the bar: the answer to a question on the
 * side, or where an old conversation was left. A long one rolls inside it.
 */
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { Pressable, ScrollView, StyleSheet, useWindowDimensions, View } from "react-native";
import Animated, { FadeIn, FadeOut } from "react-native-reanimated";
import Svg, { Defs, LinearGradient, Rect, Stop } from "react-native-svg";

import { radius } from "@/shared/theme/tokens";
import { useTheme } from "@/shared/theme/useTheme";
import { Icon, type IconName } from "@/shared/ui/Icon";
import { Markdown } from "@/shared/ui/markdown";
import { Txt } from "@/shared/ui/Txt";

const TOP = 14;
const BOTTOM = 14;
const GAP = 8;
const FADE = 28;
/** A line under the title: what it has before it was measured. */
const LEAST = 78;
const MOST = 300;

/** How tall a card is on this screen: as its words need, and never so tall that it hides the conversation. */
export function useNoteHeight(): [number, (needed: number) => void] {
  const { height } = useWindowDimensions();
  const [needed, setNeeded] = useState(LEAST);
  return [Math.max(LEAST, Math.min(needed, MOST, height * 0.36)), setNeeded];
}

type NoteCardProps = {
  title: string;
  /** What it says. Without it there is only the line. */
  text?: string;
  /** Said quietly in place of the text: it is being written, or why it is not. */
  line?: string;
  closeLabel: string;
  onClose: () => void;
  onCopy?: () => void;
  onAgain?: () => void;
  onNeeds: (height: number) => void;
};

export function NoteCard({
  title,
  text,
  line,
  closeLabel,
  onClose,
  onCopy,
  onAgain,
  onNeeds,
}: NoteCardProps) {
  const { t } = useTranslation();
  const { colors } = useTheme();
  const [head, setHead] = useState(0);
  const [body, setBody] = useState(0);
  const [room, setRoom] = useState(0);
  const tell = (top: number, words: number) => {
    if (top > 0 && words > 0) onNeeds(Math.ceil(TOP + top + GAP + words));
  };
  const rolls = room > 0 && body > room + 1;
  return (
    <Animated.View
      entering={FadeIn.duration(200)}
      exiting={FadeOut.duration(80)}
      style={[styles.box, { backgroundColor: colors.soft }]}
    >
      <View
        style={styles.head}
        onLayout={({ nativeEvent }) => {
          setHead(nativeEvent.layout.height);
          tell(nativeEvent.layout.height, body);
        }}
      >
        <Txt
          variant="small"
          color="muted"
          numberOfLines={2}
          maxFontSizeMultiplier={1.3}
          style={styles.title}
        >
          {title}
        </Txt>
        {onCopy ? <Mark icon="copy" label={t("actions.copy")} onPress={onCopy} /> : null}
        <Mark icon="close" label={closeLabel} onPress={onClose} />
      </View>
      <View style={styles.room} onLayout={(event) => setRoom(event.nativeEvent.layout.height)}>
        <ScrollView
          scrollEnabled={rolls}
          keyboardShouldPersistTaps="always"
          onContentSizeChange={(_width, height) => {
            setBody(height);
            tell(head, height);
          }}
        >
          <View accessibilityLiveRegion="polite" style={styles.words}>
            {text === undefined ? null : <Markdown text={text} />}
            {line === undefined ? null : (
              <View style={styles.line}>
                <Txt color="muted" style={styles.said}>
                  {line}
                </Txt>
                {onAgain ? (
                  <Pressable
                    accessibilityRole="button"
                    onPress={onAgain}
                    hitSlop={{ top: 12, bottom: 12, left: 12, right: 12 }}
                    style={({ pressed }) => ({ opacity: pressed ? 0.5 : 1 })}
                  >
                    <Txt variant="label">{t("load.again")}</Txt>
                  </Pressable>
                ) : null}
              </View>
            )}
          </View>
        </ScrollView>
        {rolls ? (
          <Svg width="100%" height={FADE} pointerEvents="none" style={styles.fade}>
            <Defs>
              <LinearGradient id="note" x1="0" y1="0" x2="0" y2="1">
                <Stop offset="0" stopColor={colors.soft} stopOpacity={0} />
                <Stop offset="1" stopColor={colors.soft} stopOpacity={1} />
              </LinearGradient>
            </Defs>
            <Rect width="100%" height={FADE} fill="url(#note)" />
          </Svg>
        ) : null}
      </View>
    </Animated.View>
  );
}

function Mark({ icon, label, onPress }: { icon: IconName; label: string; onPress: () => void }) {
  const { colors } = useTheme();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      onPress={onPress}
      hitSlop={{ top: 13, bottom: 13, left: 9, right: 9 }}
      style={({ pressed }) => ({ opacity: pressed ? 0.5 : 1 })}
    >
      <Icon name={icon} size={18} color={colors.muted} />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  box: { flex: 1, borderRadius: radius.inner, overflow: "hidden", paddingTop: TOP },
  head: { flexDirection: "row", alignItems: "flex-start", gap: 18, paddingHorizontal: 18 },
  title: { flex: 1 },
  room: { flex: 1, marginTop: GAP },
  words: { paddingHorizontal: 18, paddingBottom: BOTTOM },
  line: { flexDirection: "row", alignItems: "center", gap: 12 },
  said: { flex: 1 },
  fade: { position: "absolute", left: 0, right: 0, bottom: 0 },
});
