/**
 * The platform's settings that make sense on a phone. What needs a large screen
 * stays in the platform, and the last line says so.
 */
import type { ReactNode } from "react";
import { useTranslation } from "react-i18next";
import { Pressable, StyleSheet, View } from "react-native";

import { usePreferences, type ThemeChoice } from "@/shared/preferences";
import { radius, spacing } from "@/shared/theme/tokens";
import { useTheme } from "@/shared/theme/useTheme";
import { Icon } from "@/shared/ui/Icon";
import { Sheet, usePanels } from "@/shared/ui/panels";
import { Txt } from "@/shared/ui/Txt";

import { Choice } from "./Choice";
import { Toggle } from "./Toggle";

/** Each language in its own words, so that everyone finds theirs. */
const LANGUAGES = [
  { id: "el", label: "Ελληνικά" },
  { id: "en", label: "English" },
];
const VOICES = [
  { id: "marin", label: "Marin" },
  { id: "cedar", label: "Cedar" },
];

type SettingsSheetProps = {
  /** Who is signed in, and the way they did it, by its own name. */
  account: { name: string; provider: string };
  onSignOut: () => void;
};

export function SettingsSheet({ account, onSignOut }: SettingsSheetProps) {
  const { t, i18n } = useTranslation();
  const { colors } = useTheme();
  const open = usePanels((panels) => panels.sheet === "settings");
  const close = usePanels((panels) => panels.closeSheet);
  const { change, ...chosen } = usePreferences();
  const themes: { id: ThemeChoice; label: string }[] = [
    { id: "system", label: t("settings.themeSystem") },
    { id: "light", label: t("settings.themeLight") },
    { id: "dark", label: t("settings.themeDark") },
  ];
  return (
    <Sheet open={open} tall title={t("settings.title")} onClose={close}>
      <View style={styles.account}>
        <View style={[styles.person, { backgroundColor: colors.ink }]}>
          <Icon name="person" color={colors.onInk} />
        </View>
        <View style={styles.words}>
          <Txt variant="label" numberOfLines={1}>
            {account.name}
          </Txt>
          <Txt variant="small" color="muted">
            {t("settings.signedInWith", { name: account.provider })}
          </Txt>
        </View>
      </View>
      <Group title={t("settings.general")}>
        <Choice
          label={t("settings.theme")}
          value={chosen.theme}
          options={themes}
          onChange={(theme) => change({ theme })}
        />
        <Choice
          label={t("settings.language")}
          value={i18n.language}
          options={LANGUAGES}
          onChange={(language) => change({ language })}
        />
      </Group>
      <Group title={t("settings.notifications")}>
        <Toggle
          label={t("settings.notifyRequests")}
          on={chosen.notifyRequests}
          onChange={(notifyRequests) => change({ notifyRequests })}
        />
        <Toggle
          label={t("settings.notifyAnswers")}
          on={chosen.notifyAnswers}
          onChange={(notifyAnswers) => change({ notifyAnswers })}
        />
      </Group>
      <Group title={t("settings.personalization")}>
        <Toggle
          label={t("settings.agentMemory")}
          line={t("settings.agentMemoryLine")}
          on={chosen.agentMemory}
          onChange={(agentMemory) => change({ agentMemory })}
        />
        <Toggle
          label={t("settings.chatHistory")}
          line={t("settings.chatHistoryLine")}
          on={chosen.chatHistory}
          onChange={(chatHistory) => change({ chatHistory })}
        />
      </Group>
      <Group title={t("settings.voice")}>
        <Choice
          label={t("settings.omniVoice")}
          value={chosen.voice}
          options={VOICES}
          onChange={(voice) => change({ voice })}
        />
      </Group>
      <Pressable
        accessibilityRole="button"
        onPress={onSignOut}
        style={({ pressed }) => [
          styles.signOut,
          { borderColor: colors.ink, backgroundColor: pressed ? colors.soft : undefined },
        ]}
      >
        <Txt variant="label">{t("settings.signOut")}</Txt>
      </Pressable>
      <Txt variant="small" color="muted" style={styles.note}>
        {t("settings.elsewhere")}
      </Txt>
    </Sheet>
  );
}

function Group({ title, children }: { title: string; children: ReactNode }) {
  const { colors } = useTheme();
  return (
    <>
      <Txt variant="small" color="muted" accessibilityRole="header" style={styles.title}>
        {title}
      </Txt>
      <View style={[styles.group, { backgroundColor: colors.soft }]}>{children}</View>
    </>
  );
}

const PERSON = 48;

const styles = StyleSheet.create({
  account: {
    flexDirection: "row",
    alignItems: "center",
    gap: 14,
    paddingHorizontal: 10,
    paddingVertical: 4,
  },
  person: {
    width: PERSON,
    height: PERSON,
    borderRadius: PERSON / 2,
    alignItems: "center",
    justifyContent: "center",
  },
  words: { flex: 1 },
  title: { paddingHorizontal: 10, paddingTop: 18, paddingBottom: 8 },
  group: { borderRadius: radius.card, paddingHorizontal: 16, paddingVertical: 6 },
  signOut: {
    minHeight: 52,
    marginTop: 20,
    borderRadius: 26,
    borderWidth: 1.5,
    alignItems: "center",
    justifyContent: "center",
  },
  note: { paddingHorizontal: 10, paddingTop: spacing.md },
});
