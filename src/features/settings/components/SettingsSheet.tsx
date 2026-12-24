/**
 * The platform's settings that make sense on a phone. What needs a large screen
 * stays in the platform, and the last line says so.
 */
import { useRouter } from "expo-router";
import { useState, type ReactNode } from "react";
import { useTranslation } from "react-i18next";
import { Pressable, StyleSheet, View } from "react-native";

import { usePreferences, type ThemeChoice } from "@/shared/preferences";
import { radius, spacing } from "@/shared/theme/tokens";
import { useTheme } from "@/shared/theme/useTheme";
import { Choice } from "@/shared/ui/Choice";
import { Face } from "@/shared/ui/Face";
import { Icon } from "@/shared/ui/Icon";
import { Sheet, usePanels } from "@/shared/ui/panels";
import { Row } from "@/shared/ui/Row";
import { Toggle } from "@/shared/ui/Toggle";
import { Txt } from "@/shared/ui/Txt";

import { Archive } from "./Archive";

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
  const closeAll = usePanels((panels) => panels.closeAll);
  const router = useRouter();
  const { change, ...chosen } = usePreferences();
  const [archive, setArchive] = useState(false);
  // It opens at its beginning, whatever it was left at.
  const [was, setWas] = useState(open);
  if (open !== was) {
    setWas(open);
    if (open) setArchive(false);
  }
  const read = (id: string) => {
    closeAll();
    router.dismissTo("/");
    router.push(`/chat/${encodeURIComponent(id)}`);
  };
  const themes: { id: ThemeChoice; label: string }[] = [
    { id: "system", label: t("settings.themeSystem") },
    { id: "light", label: t("settings.themeLight") },
    { id: "dark", label: t("settings.themeDark") },
  ];
  if (archive)
    return (
      <Sheet
        open={open}
        tall
        page="archive"
        title={t("settings.archive")}
        onClose={close}
        onBack={() => setArchive(false)}
      >
        <Archive onOpen={read} />
      </Sheet>
    );
  return (
    <Sheet open={open} tall title={t("settings.title")} onClose={close}>
      <View style={styles.account}>
        <Face name={account.name} size={76} />
        <Txt variant="heading" numberOfLines={1} style={styles.name}>
          {account.name}
        </Txt>
        <Txt variant="small" color="muted">
          {t("settings.signedInWith", { name: account.provider })}
        </Txt>
      </View>
      <Group title={t("settings.general")}>
        <Choice
          icon="sun"
          label={t("settings.theme")}
          value={chosen.theme}
          options={themes}
          onChange={(theme) => change({ theme })}
        />
        <Choice
          icon="globe"
          label={t("settings.language")}
          value={i18n.language}
          options={LANGUAGES}
          onChange={(language) => change({ language })}
        />
        <Choice
          icon="waves"
          label={t("settings.omniVoice")}
          value={chosen.voice}
          options={VOICES}
          onChange={(voice) => change({ voice })}
        />
      </Group>
      <Group title={t("settings.notifications")}>
        <Toggle
          icon="shield"
          label={t("settings.notifyRequests")}
          on={chosen.notifyRequests}
          onChange={(notifyRequests) => change({ notifyRequests })}
        />
        <Toggle
          icon="chat"
          label={t("settings.notifyAnswers")}
          on={chosen.notifyAnswers}
          onChange={(notifyAnswers) => change({ notifyAnswers })}
        />
      </Group>
      <Group title={t("settings.personalization")}>
        <Toggle
          icon="memory"
          label={t("settings.agentMemory")}
          line={t("settings.agentMemoryLine")}
          on={chosen.agentMemory}
          onChange={(agentMemory) => change({ agentMemory })}
        />
        <Toggle
          icon="clock"
          label={t("settings.chatHistory")}
          line={t("settings.chatHistoryLine")}
          on={chosen.chatHistory}
          onChange={(chatHistory) => change({ chatHistory })}
        />
      </Group>
      <Group title={t("chats.title")}>
        <Pressable
          accessibilityRole="button"
          onPress={() => setArchive(true)}
          style={({ pressed }) => ({ opacity: pressed ? 0.6 : 1 })}
        >
          <Row icon="archive" label={t("settings.archive")}>
            <Icon name="next" size={18} color={colors.muted} />
          </Row>
        </Pressable>
      </Group>
      <View style={[styles.group, styles.last, { backgroundColor: colors.soft }]}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={t("settings.signOut")}
          onPress={onSignOut}
          style={({ pressed }) => ({ opacity: pressed ? 0.6 : 1 })}
        >
          <Row icon="exit" label={t("settings.signOut")} />
        </Pressable>
      </View>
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

const styles = StyleSheet.create({
  account: { alignItems: "center", paddingTop: spacing.sm, paddingHorizontal: 10 },
  name: { marginTop: spacing.md },
  title: { paddingHorizontal: 10, paddingTop: 18, paddingBottom: 8 },
  group: { borderRadius: radius.card, paddingHorizontal: 16, paddingVertical: 6 },
  last: { marginTop: 18 },
  note: { paddingHorizontal: 10, paddingTop: spacing.md },
});
