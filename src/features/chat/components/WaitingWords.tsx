/**
 * What the person wrote while the answer is being written, until the agent has it. It stands
 * over the bar and not in the conversation, where a growing answer would push it around.
 */
import { useTranslation } from "react-i18next";
import { Pressable, ScrollView, StyleSheet, View } from "react-native";
import Animated, { FadeIn, FadeOut } from "react-native-reanimated";

import { lookOf } from "@/shared/commands";
import { radius } from "@/shared/theme/tokens";
import { useTheme } from "@/shared/theme/useTheme";
import { Icon } from "@/shared/ui/Icon";
import { toast } from "@/shared/ui/toast";
import { Txt } from "@/shared/ui/Txt";
import {
  MOST_WAITING,
  takeBack,
  useWorkspace,
  type WaitingWords as Words,
} from "@/shared/workspace";

const LINE = 44;
/** With a line on why it did not get there. */
const TALL_LINE = 64;
/** More than this, and they roll. */
const MOST_HEIGHT = 3.5 * LINE;

const heightOf = ({ problem }: Words) => (problem ? TALL_LINE : LINE);
const linesHeight = (words: Words[]) =>
  Math.min(
    MOST_HEIGHT,
    words.reduce((sum, item) => sum + heightOf(item), 0),
  );
/** The room it takes. More than one has a line over them that speaks for all. */
export const waitingHeight = (words: Words[]): number =>
  linesHeight(words) + (words.length > 1 ? LINE : 0);

type WaitingWordsProps = {
  conversationId: string;
  words: Words[];
  /** They go back where they were written. */
  onBack: (words: Words) => void;
  /** Nothing is waited for but the end of the answer: it can be now. */
  onNow?: () => void;
};

export function WaitingWords({ conversationId, words, onBack, onNow }: WaitingWordsProps) {
  const { t } = useTranslation();
  const { colors } = useTheme();
  const resend = useWorkspace((work) => work.resend);
  const there = words.filter(({ sending, problem }) => !sending && !problem).length;
  const several = words.length > 1;

  const back = async (item: Words) => {
    try {
      const taken = await takeBack(conversationId, item.id);
      if (taken) onBack(taken);
      else toast(t("queue.late"));
    } catch {
      toast(t("manage.problem.failed"));
    }
  };
  const now = onNow && there > 0 ? <Word label={t("queue.now")} onPress={onNow} /> : null;
  return (
    <Animated.View
      entering={FadeIn.duration(200)}
      exiting={FadeOut.duration(80)}
      style={[styles.box, { backgroundColor: colors.soft }]}
    >
      {several ? (
        <View style={[styles.line, { height: LINE }]}>
          <Icon name="waiting" size={16} color={colors.muted} />
          <Txt variant="small" color="muted" numberOfLines={1} style={styles.words}>
            {t("queue.waiting", { count: words.length })}
          </Txt>
          {now}
        </View>
      ) : null}
      <ScrollView
        style={{ height: linesHeight(words) }}
        scrollEnabled={words.length > 3}
        keyboardShouldPersistTaps="always"
        showsVerticalScrollIndicator={false}
      >
        {words.map((item) => {
          const { id, text, command, sending, problem } = item;
          const said = [command && lookOf(command, t).label, text].filter(Boolean).join("  ");
          return (
            <View key={id} style={[styles.line, { height: heightOf(item) }]}>
              {several ? null : <Icon name="waiting" size={16} color={colors.muted} />}
              <View style={styles.words}>
                <Txt
                  numberOfLines={1}
                  maxFontSizeMultiplier={1.3}
                  accessibilityLabel={`${t("queue.waiting", { count: 1 })}: ${said}`}
                >
                  {said}
                </Txt>
                {problem ? (
                  <Txt variant="small" color="muted" numberOfLines={1} maxFontSizeMultiplier={1.3}>
                    {/* Being busy is what it waits for: refused for that, there was no more room. */}
                    {problem === "busy"
                      ? t("queue.full", { count: MOST_WAITING })
                      : t(`chat.problem.${problem}`)}
                  </Txt>
                ) : null}
              </View>
              {problem ? (
                <Word label={t("load.again")} onPress={() => resend(conversationId, id)} />
              ) : several ? null : (
                now
              )}
              {sending ? null : (
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel={t("queue.back", { words: said })}
                  onPress={() => void back(item)}
                  hitSlop={12}
                  style={({ pressed }) => ({ opacity: pressed ? 0.5 : 1 })}
                >
                  <Icon name="close" size={18} color={colors.muted} />
                </Pressable>
              )}
            </View>
          );
        })}
      </ScrollView>
    </Animated.View>
  );
}

/** A thing to do, as a word. */
function Word({ label, onPress }: { label: string; onPress: () => void }) {
  return (
    <Pressable
      accessibilityRole="button"
      onPress={onPress}
      hitSlop={{ top: 12, bottom: 12, left: 8, right: 4 }}
      style={({ pressed }) => ({ opacity: pressed ? 0.5 : 1 })}
    >
      <Txt variant="small" maxFontSizeMultiplier={1.3}>
        {label}
      </Txt>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  box: { flex: 1, borderRadius: radius.inner, overflow: "hidden" },
  line: { flexDirection: "row", alignItems: "center", gap: 10, paddingHorizontal: 16 },
  words: { flex: 1 },
});
