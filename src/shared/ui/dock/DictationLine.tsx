/** While a message is said: the voice as it comes, and for how long. Then that it is being written down. */
import { useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import { StyleSheet, View } from "react-native";
import Animated, {
  FadeIn,
  useAnimatedStyle,
  useSharedValue,
  type SharedValue,
} from "react-native-reanimated";

import { useTheme } from "@/shared/theme/useTheme";
import { Txt } from "@/shared/ui/Txt";
import { onVoiceLevel } from "@/shared/voice";

import { TEXT_LINE } from "./geometry";

/** One line for each tenth of a second, as many as fit. */
const STEP = 6;
const THICK = 3;
const TIME = 52;

type DictationLineProps = { writing: boolean; width: number };

export function DictationLine({ writing, width }: DictationLineProps) {
  const { t } = useTranslation();
  const count = Math.floor((width - TIME) / STEP);
  const levels = useSharedValue<number[]>([]);
  const [seconds, setSeconds] = useState(0);
  useEffect(
    () => onVoiceLevel((level) => levels.set([...levels.get().slice(1 - count), level])),
    [levels, count],
  );
  useEffect(() => {
    if (writing) return;
    const timer = setInterval(() => setSeconds((now) => now + 1), 1000);
    return () => clearInterval(timer);
  }, [writing]);
  return (
    <Animated.View
      key={String(writing)}
      entering={FadeIn.duration(200)}
      style={[styles.line, { width }]}
    >
      {writing ? (
        <Txt color="onInk" accessibilityLiveRegion="polite">
          {t("dictation.writing")}
        </Txt>
      ) : (
        <>
          <View accessible accessibilityLabel={t("voice.listening")} style={styles.wave}>
            {Array.from({ length: count }, (_, index) => (
              <Bar key={index} levels={levels} fromEnd={count - index} />
            ))}
          </View>
          <Txt variant="small" color="onInk" maxFontSizeMultiplier={1.2}>
            {`${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, "0")}`}
          </Txt>
        </>
      )}
    </Animated.View>
  );
}

function Bar({ levels, fromEnd }: { levels: SharedValue<number[]>; fromEnd: number }) {
  const { colors } = useTheme();
  const tall = useAnimatedStyle(() => {
    const heard = levels.get();
    const level = heard[heard.length - fromEnd];
    // Not said yet: a dot, fainter than silence.
    return {
      opacity: level === undefined ? 0.35 : 1,
      transform: [{ scaleY: Math.max(THICK / TEXT_LINE, level ?? 0) }],
    };
  });
  return <Animated.View style={[styles.bar, { backgroundColor: colors.onInk }, tall]} />;
}

const styles = StyleSheet.create({
  line: {
    height: TEXT_LINE,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  wave: { flexDirection: "row", gap: STEP - THICK },
  bar: { width: THICK, height: TEXT_LINE, borderRadius: THICK / 2 },
});
