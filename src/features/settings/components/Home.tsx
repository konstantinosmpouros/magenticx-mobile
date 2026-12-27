/** The first page: what is chosen in place, and the way to all the others. */
import { useTranslation } from "react-i18next";
import { StyleSheet, View } from "react-native";

import { REALTIME_VOICES } from "@/core";
import { LANGUAGES } from "@/shared/i18n";
import { usePreferences, type ThemeChoice } from "@/shared/preferences";
import { canBeTold } from "@/shared/push";
import { useSession } from "@/shared/session";
import { spacing } from "@/shared/theme/tokens";
import { Choice } from "@/shared/ui/Choice";
import { Face } from "@/shared/ui/Face";
import { Txt } from "@/shared/ui/Txt";

import { archiveList } from "../archive";
import { useHeld } from "../held";
import { shares, startLinks } from "../links";
import { notifications } from "../notifications";
import { preferences } from "../preferences";
import { providers } from "../providers";
import type { Go } from "./pages";
import { Group, Line, Note } from "./parts";

type HomeProps = {
  /** Who is signed in, and the way they did it, by its own name. */
  account: { name: string; provider: string };
  go: Go;
  onSignOut: () => void;
};

export function Home({ account, go, onSignOut }: HomeProps) {
  const { t, i18n } = useTranslation();
  const { theme, change } = usePreferences();
  /** What belongs to an account is not there for them. */
  const guest = useSession((session) => session.guest);
  const voice = useHeld(preferences).value?.voiceModeVoice;
  const working = useHeld(providers).value?.filter(({ state }) => state === "active").length;
  /** Nothing to choose on a phone that cannot be told, or while the platform knows of none. */
  const told = Boolean(useHeld(notifications).value) && canBeTold();
  const open = useHeld(shares).value?.activeTotal;
  const themes: { id: ThemeChoice; label: string }[] = [
    { id: "system", label: t("settings.themeSystem") },
    { id: "light", label: t("settings.themeLight") },
    { id: "dark", label: t("settings.themeDark") },
  ];
  return (
    <>
      <View style={styles.account}>
        <Face name={account.name} size={76} />
        <Txt variant="heading" numberOfLines={1} style={styles.name}>
          {account.name}
        </Txt>
        <Txt variant="small" color="muted">
          {guest ? t("demo.line") : t("settings.signedInWith", { name: account.provider })}
        </Txt>
      </View>
      <Group title={t("settings.general")}>
        <Choice
          icon="sun"
          label={t("settings.theme")}
          value={theme}
          options={themes}
          onChange={(next) => change({ theme: next })}
        />
        <Choice
          icon="globe"
          label={t("settings.language")}
          value={i18n.language}
          options={LANGUAGES}
          onChange={(language) => change({ language })}
        />
        {told ? (
          <Line
            icon="bell"
            label={t("notifications.title")}
            onPress={() => go({ name: "notifications" })}
          />
        ) : null}
      </Group>
      {guest ? null : (
        <>
          <Group title={t("settings.agents")}>
            <Line
              icon="palette"
              label={t("settings.personal.title")}
              onPress={() => go({ name: "personal" })}
            />
            <Line
              icon="waves"
              label={t("settings.voice.title")}
              now={REALTIME_VOICES.find(({ id }) => id === voice)?.label}
              onPress={() => go({ name: "voice" })}
            />
            <Line
              icon="cable"
              label={t("settings.providers.title")}
              now={
                working === undefined
                  ? undefined
                  : working === 0
                    ? t("settings.providers.none")
                    : t("settings.providers.active", { count: working })
              }
              onPress={() => go({ name: "providers" })}
            />
          </Group>
          <Group title={t("settings.data")}>
            <Line
              icon="archive"
              label={t("settings.archive")}
              onPress={() => {
                archiveList.start();
                go({ name: "archive" });
              }}
            />
            <Line
              icon="link"
              label={t("settings.links.title")}
              now={open ? String(open) : undefined}
              onPress={() => {
                startLinks();
                go({ name: "links" });
              }}
            />
            <Line
              icon="database"
              label={t("settings.export.title")}
              onPress={() => go({ name: "export" })}
            />
          </Group>
          <Group title={t("settings.you")}>
            <Line
              icon="person"
              label={t("settings.account.title")}
              onPress={() => go({ name: "account" })}
            />
            <Line
              icon="key"
              label={t("settings.security.title")}
              onPress={() => go({ name: "security" })}
            />
          </Group>
        </>
      )}
      <Group>
        <Line
          icon="question"
          label={t("settings.help.title")}
          onPress={() => go({ name: "help" })}
        />
        <Line
          here
          icon="exit"
          label={t(guest ? "demo.leave" : "settings.signOut")}
          onPress={onSignOut}
        />
      </Group>
      {guest ? null : <Note>{t("settings.elsewhere")}</Note>}
    </>
  );
}

const styles = StyleSheet.create({
  account: { alignItems: "center", paddingTop: spacing.sm, paddingHorizontal: 10 },
  name: { marginTop: spacing.md },
});
