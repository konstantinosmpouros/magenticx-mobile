/** Anything an answer holds besides words: a file, a research, a workflow, work handed on. One quiet card for all of them. */
import { Image, Pressable, StyleSheet, View } from "react-native";

import { radius } from "@/shared/theme/tokens";
import { useTheme } from "@/shared/theme/useTheme";
import { Icon, type IconName } from "@/shared/ui/Icon";
import { Txt } from "@/shared/ui/Txt";

import { Breathing } from "./Breathing";
import { Progress } from "./Progress";

const MARK = 46;

type ResultCardProps = {
  icon: IconName;
  /** In place of the icon, when it has a picture. */
  picture?: string | null;
  title: string;
  /** How it stands, or what it is doing now. */
  line?: string;
  /** Still being worked on. */
  live?: boolean;
  /** How far it has come, from 0 to 1, when that is known. */
  progress?: number;
  busy?: boolean;
  /** Nothing: there is nothing to open yet. */
  onPress?: () => void;
};

export function ResultCard({
  icon,
  picture,
  title,
  line,
  live = false,
  progress,
  busy = false,
  onPress,
}: ResultCardProps) {
  const { colors } = useTheme();
  return (
    <Pressable
      accessibilityRole={onPress ? "button" : undefined}
      accessibilityLabel={line ? `${title}, ${line}` : title}
      accessibilityState={{ busy: live || busy }}
      disabled={!onPress || busy}
      onPress={onPress}
      style={({ pressed }) => [
        styles.card,
        { backgroundColor: colors.soft, opacity: busy ? 0.5 : pressed ? 0.7 : 1 },
      ]}
    >
      <View style={[styles.mark, { backgroundColor: colors.background }]}>
        {picture ? (
          <Image source={{ uri: picture }} resizeMode="cover" style={styles.picture} />
        ) : (
          <Icon name={icon} color={colors.ink} />
        )}
      </View>
      <View style={styles.words}>
        <Txt variant="label" numberOfLines={1}>
          {title}
        </Txt>
        {line ? (
          <Txt variant="small" color="muted" numberOfLines={1}>
            {line}
          </Txt>
        ) : null}
        {progress === undefined ? null : <Progress at={progress} />}
      </View>
      {live ? (
        <Breathing style={[styles.dot, { backgroundColor: colors.ink }]} />
      ) : onPress ? (
        <Icon name="next" size={18} color={colors.muted} />
      ) : null}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  card: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    padding: 10,
    paddingRight: 14,
    borderRadius: radius.inner,
  },
  mark: {
    width: MARK,
    height: MARK,
    borderRadius: 15,
    overflow: "hidden",
    alignItems: "center",
    justifyContent: "center",
  },
  picture: { width: MARK, height: MARK },
  words: { flex: 1, gap: 1 },
  dot: { width: 8, height: 8, borderRadius: 4, marginHorizontal: 5 },
});
