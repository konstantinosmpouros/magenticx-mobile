/** The pieces every page of a result is made of. */
import { use, useState, type ReactNode } from "react";
import { useTranslation } from "react-i18next";
import { Pressable, StyleSheet, View } from "react-native";
import Svg, { Defs, LinearGradient, Rect, Stop } from "react-native-svg";

import { fonts, radius, spacing } from "@/shared/theme/tokens";
import { useTheme } from "@/shared/theme/useTheme";
import { Icon, type IconName } from "@/shared/ui/Icon";
import { Ground } from "@/shared/ui/markdown";
import { Txt } from "@/shared/ui/Txt";

/** A word about what is shown, and not a part of it. */
export const Quiet = ({ children }: { children: ReactNode }) => (
  <Txt variant="small" color="muted">
    {children}
  </Txt>
);

/** Shows the rest of what is there, or less of it. */
export function More({
  quiet = false,
  children,
  onPress,
}: {
  quiet?: boolean;
  children: string;
  onPress: () => void;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      hitSlop={4}
      onPress={onPress}
      style={({ pressed }) => [styles.more, { opacity: pressed ? 0.5 : 1 }]}
    >
      <Txt
        variant="small"
        color={quiet ? "muted" : "ink"}
        style={quiet ? undefined : styles.strong}
      >
        {children}
      </Txt>
    </Pressable>
  );
}

const FOLDED = 300;
const FADE = 64;

/** More than a look takes in: then it shows its beginning. */
export const isLong = (text: string): boolean => text.length > 700 || text.split("\n").length > 14;

export function Fold({ long, children }: { long: boolean; children: ReactNode }) {
  const { t } = useTranslation();
  const { colors } = useTheme();
  const ground = colors[use(Ground)];
  const [all, setAll] = useState(false);
  if (!long) return children;
  return (
    <View>
      <View style={all ? undefined : styles.folded}>
        {children}
        {all ? null : (
          <View pointerEvents="none" style={styles.fade}>
            <Svg width="100%" height={FADE}>
              <Defs>
                <LinearGradient id="fold" x1="0" y1="0" x2="0" y2="1">
                  <Stop offset="0" stopColor={ground} stopOpacity={0} />
                  <Stop offset="1" stopColor={ground} stopOpacity={1} />
                </LinearGradient>
              </Defs>
              <Rect width="100%" height={FADE} fill="url(#fold)" />
            </Svg>
          </View>
        )}
      </View>
      <More onPress={() => setAll(!all)}>{t(all ? "results.less" : "results.all")}</More>
    </View>
  );
}

/** What went wrong, before anything else. */
export function Trouble({ title, why }: { title?: string; why: string }) {
  const { t } = useTranslation();
  const { colors } = useTheme();
  return (
    <View style={[styles.trouble, { backgroundColor: colors.soft }]}>
      <View style={styles.sign}>
        <Icon name="failed" size={19} color={colors.ink} />
      </View>
      <View style={styles.words}>
        <Txt variant="label">{title ?? t("results.wrong")}</Txt>
        <Txt variant="small" color="muted" selectable>
          {why.charAt(0).toUpperCase() + why.slice(1)}
        </Txt>
      </View>
    </View>
  );
}

type LineProps = {
  icon?: IconName;
  /** Stands for it in the place of an icon. */
  mark?: ReactNode;
  title: string;
  /** The title is a name, and what follows is about it. */
  named?: boolean;
  text?: string | null;
  /** Said as it is, not as something beside the title. */
  loud?: boolean;
  facts?: string[];
  /** A word at its end. */
  end?: string;
  /** There is more of it. */
  onPress?: () => void;
};

/** One of several things under each other. */
export function Line({
  icon,
  mark,
  title,
  named,
  text,
  loud,
  facts = [],
  end,
  onPress,
}: LineProps) {
  const { colors } = useTheme();
  return (
    <Pressable
      accessibilityRole={onPress ? "button" : undefined}
      disabled={!onPress}
      onPress={onPress}
      style={({ pressed }) => [
        styles.line,
        { backgroundColor: pressed ? colors.soft : undefined },
        !text && facts.length === 0 && styles.middle,
      ]}
    >
      {icon || mark ? (
        <View style={styles.sign}>
          {mark ?? (icon && <Icon name={icon} size={19} color={colors.muted} />)}
        </View>
      ) : null}
      <View style={styles.words}>
        <Txt variant={named ? "label" : "body"} numberOfLines={2}>
          {title}
        </Txt>
        {text ? (
          <Txt
            variant={loud ? "body" : "small"}
            color={loud ? "ink" : "muted"}
            numberOfLines={loud ? undefined : 2}
          >
            {text}
          </Txt>
        ) : null}
        {facts.length > 0 ? (
          <View style={styles.facts}>
            {facts.map((fact) => (
              <Txt key={fact} variant="small" color="muted">
                {fact}
              </Txt>
            ))}
          </View>
        ) : null}
      </View>
      {end ? <Quiet>{end}</Quiet> : null}
      {onPress ? (
        <View style={styles.sign}>
          <Icon name="next" size={18} color={colors.muted} />
        </View>
      ) : null}
    </Pressable>
  );
}

export const Lines = ({ children }: { children: ReactNode }) => (
  <View style={styles.lines}>{children}</View>
);

/** Letters of a machine: a command, a line of a file. */
export const monoStyle = { fontFamily: fonts.mono, fontSize: 13, lineHeight: 20 };

const styles = StyleSheet.create({
  // Its room for a finger is not a gap for the eye.
  more: { alignSelf: "flex-start", paddingVertical: 10, marginVertical: -4 },
  strong: { fontFamily: fonts.medium },
  folded: { maxHeight: FOLDED, overflow: "hidden" },
  fade: { position: "absolute", left: 0, right: 0, bottom: 0, height: FADE },
  trouble: {
    flexDirection: "row",
    gap: spacing.md,
    borderRadius: radius.inner,
    paddingVertical: 14,
    paddingHorizontal: 18,
  },
  sign: { height: 22, justifyContent: "center" },
  words: { flex: 1, gap: 1 },
  lines: { marginHorizontal: -10 },
  line: {
    flexDirection: "row",
    gap: 14,
    paddingVertical: 11,
    paddingHorizontal: 10,
    borderRadius: radius.mark + spacing.md,
  },
  middle: { alignItems: "center" },
  facts: { flexDirection: "row", flexWrap: "wrap", columnGap: spacing.md },
});
