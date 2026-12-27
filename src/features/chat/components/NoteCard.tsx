/**
 * What the agent says beside the conversation, over the bar: where an old one was left. A long
 * note rolls inside it. It comes up from behind the bar once it knows how tall it is, so it never
 * grows before the eyes, and goes back there sooner than it came.
 */
import { useEffect, useState } from "react";
import { Pressable, ScrollView, StyleSheet, useWindowDimensions, View } from "react-native";
import Animated, {
  Easing,
  FadeOutDown,
  ReduceMotion,
  useAnimatedStyle,
  useSharedValue,
  withDelay,
  withTiming,
} from "react-native-reanimated";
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
/** A line under the title. */
const LEAST = 78;
const MOST = 300;
/** How far down it begins: behind the bar. */
const RISE = 28;
const COMES_MS = 280;
/** The words make room first, or they would be seen through it. */
const AFTER_MS = 100;
const LEAVES = FadeOutDown.duration(180)
  .easing(Easing.in(Easing.quad))
  .reduceMotion(ReduceMotion.System);

/** How tall a card is on this screen: as its words need, and never so tall that it hides the conversation. Nothing until it is measured. */
export function useNoteHeight(): [number, (needed: number) => void] {
  const { height } = useWindowDimensions();
  const [needed, setNeeded] = useState(0);
  const most = Math.max(LEAST, Math.min(needed, MOST, height * 0.36));
  return [needed > 0 ? most : 0, setNeeded];
}

type NoteCardProps = {
  /** From `useNoteHeight`. */
  height: number;
  title: string;
  text: string;
  closeLabel: string;
  onClose: () => void;
  onNeeds: (height: number) => void;
};

export function NoteCard({ height, title, text, closeLabel, onClose, onNeeds }: NoteCardProps) {
  const { colors } = useTheme();
  const [head, setHead] = useState(0);
  const [body, setBody] = useState(0);
  const [room, setRoom] = useState(0);
  // Told once both are known: the phone measures them in one go, so neither handler sees the other's.
  useEffect(() => {
    if (head > 0 && body > 0) onNeeds(Math.ceil(TOP + head + GAP + body));
  }, [head, body, onNeeds]);
  const placed = height > 0;
  const shown = useSharedValue(0);
  useEffect(() => {
    if (!placed) return;
    shown.set(
      withDelay(
        AFTER_MS,
        withTiming(1, { duration: COMES_MS, easing: Easing.out(Easing.cubic) }),
        ReduceMotion.System,
      ),
    );
  }, [placed, shown]);
  const rising = useAnimatedStyle(() => ({
    opacity: shown.value,
    transform: [{ translateY: (1 - shown.value) * RISE }],
  }));
  const rolls = room > 0 && body > room + 1;
  return (
    <Animated.View
      exiting={LEAVES}
      style={[styles.box, { height: height || LEAST, backgroundColor: colors.soft }, rising]}
    >
      <View style={styles.head} onLayout={({ nativeEvent }) => setHead(nativeEvent.layout.height)}>
        <Txt
          variant="small"
          color="muted"
          numberOfLines={2}
          maxFontSizeMultiplier={1.3}
          style={styles.title}
        >
          {title}
        </Txt>
        <Mark icon="close" label={closeLabel} onPress={onClose} />
      </View>
      <View style={styles.room} onLayout={(event) => setRoom(event.nativeEvent.layout.height)}>
        <ScrollView
          scrollEnabled={rolls}
          keyboardShouldPersistTaps="always"
          onContentSizeChange={(_width, height) => setBody(height)}
        >
          <View accessibilityLiveRegion="polite" style={styles.words}>
            <Markdown text={text} />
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
  box: { borderRadius: radius.inner, overflow: "hidden", paddingTop: TOP },
  head: { flexDirection: "row", alignItems: "flex-start", gap: 18, paddingHorizontal: 18 },
  title: { flex: 1 },
  room: { flex: 1, marginTop: GAP },
  words: { paddingHorizontal: 18, paddingBottom: BOTTOM },
  fade: { position: "absolute", left: 0, right: 0, bottom: 0 },
});
