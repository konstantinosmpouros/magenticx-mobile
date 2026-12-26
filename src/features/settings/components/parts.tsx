/** What the pages of the settings are made of. */
import type { ReactElement, ReactNode } from "react";
import { useTranslation } from "react-i18next";
import { Pressable, StyleSheet, View } from "react-native";

import { readEnv } from "@/shared/config/env";
import { openPage } from "@/shared/pages";
import { radius, spacing } from "@/shared/theme/tokens";
import { useTheme } from "@/shared/theme/useTheme";
import { Button } from "@/shared/ui/Button";
import { Icon, type IconName } from "@/shared/ui/Icon";
import { LoadState } from "@/shared/ui/LoadState";
import { Sheet } from "@/shared/ui/panels";
import { Row } from "@/shared/ui/Row";
import { toast } from "@/shared/ui/toast";
import { Txt } from "@/shared/ui/Txt";
import type { Loading, SendProblem } from "@/shared/workspace";

type GroupProps = {
  title?: string;
  /** What the lines have in common, said once above them. */
  line?: string;
  children: ReactNode;
};

export function Group({ title, line, children }: GroupProps) {
  const { colors } = useTheme();
  return (
    <>
      {title ? (
        <Txt variant="small" color="muted" accessibilityRole="header" style={styles.title}>
          {title}
        </Txt>
      ) : null}
      {line ? (
        <Txt variant="small" color="muted" style={styles.about}>
          {line}
        </Txt>
      ) : null}
      <View style={[styles.group, !title && styles.apart, { backgroundColor: colors.soft }]}>
        {children}
      </View>
    </>
  );
}

type LineProps = {
  icon?: IconName | ReactElement;
  label: string;
  line?: string;
  /** How it stands now, before the arrow. */
  now?: string;
  /** It does something here, instead of leading to another page. */
  here?: boolean;
  /** It opens a page in the browser. */
  outside?: boolean;
  faint?: boolean;
  disabled?: boolean;
  onPress: () => void;
};

/** A line to press. */
export function Line(props: LineProps) {
  const { icon, label, line, now, here, outside, faint, disabled, onPress } = props;
  const { colors } = useTheme();
  return (
    <Pressable
      accessibilityRole={outside ? "link" : "button"}
      accessibilityLabel={label}
      accessibilityValue={now ? { text: now } : undefined}
      accessibilityHint={line}
      accessibilityState={{ disabled: disabled ?? false }}
      disabled={disabled}
      onPress={onPress}
      style={({ pressed }) => ({ opacity: disabled ? 0.45 : pressed ? 0.6 : 1 })}
    >
      <Row icon={icon} label={label} line={line} faint={faint}>
        {now ? (
          <Txt color="muted" numberOfLines={1} style={styles.now}>
            {now}
          </Txt>
        ) : null}
        {here ? null : (
          <Icon name={outside ? "outside" : "next"} size={outside ? 16 : 18} color={colors.muted} />
        )}
      </Row>
    </Pressable>
  );
}

/** Something to know, with nothing to press. */
export function Fact({ label, value }: { label: string; value: string }) {
  return (
    <Row label={label}>
      <Txt color="muted" numberOfLines={1} style={styles.now}>
        {value}
      </Txt>
    </Row>
  );
}

export function Note({ children }: { children: string }) {
  return (
    <Txt variant="small" color="muted" style={styles.note}>
      {children}
    </Txt>
  );
}

/** In place of a page whose content is not here yet. */
export function NotHere({ state, onRetry }: { state: Loading; onRetry: () => void }) {
  return state === "ready" ? null : (
    <View style={styles.note}>
      <LoadState state={state} onRetry={onRetry} />
    </View>
  );
}

type AskProps = {
  open: boolean;
  title: string;
  body: string;
  yes: string;
  no: string;
  onYes: () => void;
  onClose: () => void;
};

/** A second thought, over the page it is about. */
export function Ask({ open, title, body, yes, no, onYes, onClose }: AskProps) {
  return (
    <Sheet open={open} title={title} onClose={onClose}>
      <Txt color="muted" style={styles.body}>
        {body}
      </Txt>
      <View style={styles.answers}>
        <View style={styles.answer}>
          <Button label={yes} onPress={onYes} />
        </View>
        <View style={styles.answer}>
          <Button quiet label={no} onPress={onClose} />
        </View>
      </View>
    </Sheet>
  );
}

type InBrowserProps = Pick<AskProps, "open" | "title" | "body" | "onClose">;

/** What needs a fresh sign-in is done on the platform's own page, in the phone's browser. */
export function InBrowser({ open, title, body, onClose }: InBrowserProps) {
  const { t } = useTranslation();
  return (
    <Ask
      {...{ open, title, body, onClose }}
      yes={t("settings.browser.open")}
      no={t("settings.browser.later")}
      onYes={() => {
        onClose();
        openPage(readEnv().apiUrl);
      }}
    />
  );
}

/** Says why something did not happen, if it did not. True when it did. */
export function useSaid() {
  const { t } = useTranslation();
  return (problem: SendProblem | undefined): boolean => {
    if (problem) toast(t(`manage.problem.${problem === "offline" ? "offline" : "failed"}`));
    return !problem;
  };
}

/** Days as this language writes them. */
export function useDay() {
  const { i18n } = useTranslation();
  return (day: Date | string, more?: Intl.DateTimeFormatOptions) =>
    new Date(day).toLocaleDateString(i18n.language, { day: "numeric", month: "short", ...more });
}

const styles = StyleSheet.create({
  title: { paddingHorizontal: 10, paddingTop: 18, paddingBottom: 8 },
  about: { paddingHorizontal: 10, paddingBottom: 10, marginTop: -4 },
  group: { borderRadius: radius.card, paddingHorizontal: 16, paddingVertical: 6 },
  apart: { marginTop: 18 },
  now: { flexShrink: 1, maxWidth: "60%", textAlign: "right" },
  note: { paddingHorizontal: 10, paddingTop: spacing.md },
  body: { paddingHorizontal: 10, paddingBottom: 18 },
  answers: { gap: 10 },
  answer: { flexDirection: "row" },
});
