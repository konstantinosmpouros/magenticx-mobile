/**
 * What the agent is at, in the conversation: only its latest step. When the next
 * one comes, this one goes up and out of sight, and the new one rises in its
 * place. Once it is past, the line says what came of it.
 */
import { use } from "react";
import { useTranslation } from "react-i18next";
import { StyleSheet, View } from "react-native";
import Animated, {
  Easing,
  Keyframe,
  LayoutAnimationConfig,
  ReduceMotion,
} from "react-native-reanimated";

import type { RunTimeline } from "@/core";
import { useTheme } from "@/shared/theme/useTheme";
import { FadingLine } from "@/shared/ui/FadingLine";

import { ServerNames } from "../hooks/useServers";
import { doingNow, stepsOf, type ThinkingBlock } from "../steps";
import { StepMark } from "./StepMark";
import { StretchLine } from "./StretchLine";
import { WorkLine } from "./WorkLine";

const MS = 340;
const easing = Easing.bezier(0.22, 1, 0.36, 1);
const RISE = new Keyframe({
  0: { opacity: 0, transform: [{ translateY: 14 }] },
  100: { opacity: 1, transform: [{ translateY: 0 }], easing },
})
  .duration(MS)
  .reduceMotion(ReduceMotion.System);
const LEAVE = new Keyframe({
  0: { opacity: 1, transform: [{ translateY: 0 }] },
  100: { opacity: 0, transform: [{ translateY: -16 }], easing },
})
  .duration(MS)
  .reduceMotion(ReduceMotion.System);

type WorkBlockProps = {
  block: ThinkingBlock;
  timeline: RunTimeline;
  /** The agent is still at work, here or further down. */
  running: boolean;
};

export function WorkBlock({ block, timeline, running }: WorkBlockProps) {
  const { t } = useTranslation();
  const { colors } = useTheme();
  const serverOf = use(ServerNames);
  if (!running || block.endedAt !== undefined)
    return (
      <StretchLine
        stretch={{ kind: "stretch", id: block.id, blocks: [block], ids: [block.id] }}
        timeline={timeline}
      />
    );

  const step = stepsOf(block, { going: running, t, serverOf }).at(-1);
  const id = step?.id ?? "none";
  const title = step ? doingNow(block, step) : t("chat.thinking");
  return (
    <WorkLine id={block.id} label={title} live>
      <LayoutAnimationConfig skipEntering>
        <View style={styles.window}>
          <Animated.View key={id} entering={RISE} exiting={LEAVE} style={styles.step}>
            {step ? <StepMark step={step} color={colors.muted} /> : null}
            <FadingLine pieces={title} color="ink" />
          </Animated.View>
        </View>
      </LayoutAnimationConfig>
    </WorkLine>
  );
}

const styles = StyleSheet.create({
  window: { flexShrink: 1, height: 28, justifyContent: "center", overflow: "hidden" },
  step: { flexDirection: "row", alignItems: "center", gap: 8 },
});
