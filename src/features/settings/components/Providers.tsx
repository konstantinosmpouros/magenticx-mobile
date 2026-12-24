/** The companies whose models the agents run on. Their keys are never typed or shown here. */
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { Pressable, StyleSheet, View } from "react-native";

import type { Provider } from "@/core";
import { useTheme } from "@/shared/theme/useTheme";
import { Icon } from "@/shared/ui/Icon";
import { Row } from "@/shared/ui/Row";
import { toast } from "@/shared/ui/toast";
import { Switch, Toggle } from "@/shared/ui/Toggle";
import { Txt } from "@/shared/ui/Txt";

import { useHeld } from "../held";
import { canSwitch, checkProvider, providers, switchProvider } from "../providers";
import type { Go } from "./pages";
import { Fact, Group, InBrowser, Line, NotHere, Note, useDay, useSaid } from "./parts";
import { ProviderPlate } from "./ProviderPlate";

/** How it stands, in a few words. */
function useStanding() {
  const { t } = useTranslation();
  return ({ state, needsKey, modelCount }: Provider): string => {
    if (state === "active") return t("settings.providers.models", { count: modelCount });
    if (state === "broken") return t("settings.providers.rejected");
    if (state === "configured") return t("settings.providers.unchecked");
    if (state === "not_configured" && needsKey) return t("settings.providers.noKey");
    return t("settings.providers.off");
  };
}

function useSwitch() {
  const { t } = useTranslation();
  const said = useSaid();
  return (provider: Provider, on: boolean) => {
    if (!canSwitch(provider)) return toast(t("settings.providers.checkFirst"));
    void switchProvider(provider, on).then(said);
  };
}

export function Providers({ go }: { go: Go }) {
  const { t } = useTranslation();
  const { colors } = useTheme();
  const standing = useStanding();
  const turn = useSwitch();
  const [asking, setAsking] = useState(false);
  const { value, state } = useHeld(providers);
  if (!value) return <NotHere state={state} onRetry={() => void providers.bring()} />;
  return (
    <>
      <Group>
        {value.map((provider) => {
          const { id, name } = provider;
          const without = provider.state === "not_configured";
          return (
            <View key={id} style={styles.row}>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={name}
                accessibilityHint={standing(provider)}
                onPress={() =>
                  without ? setAsking(true) : go({ name: "provider", id, title: name })
                }
                style={({ pressed }) => [styles.words, { opacity: pressed ? 0.6 : 1 }]}
              >
                <Row icon={<ProviderPlate id={id} />} label={name} line={standing(provider)} />
              </Pressable>
              {without ? (
                <Connect onPress={() => setAsking(true)} />
              ) : (
                <>
                  <Switch
                    label={`${t("settings.providers.use")}: ${name}`}
                    on={provider.state === "active"}
                    onChange={(on) => turn(provider, on)}
                  />
                  <Icon name="next" size={18} color={colors.muted} />
                </>
              )}
            </View>
          );
        })}
      </Group>
      <Note>{t("settings.providers.note")}</Note>
      <KeyInBrowser open={asking} onClose={() => setAsking(false)} />
    </>
  );
}

/** The small button at the end of a line that is not connected yet. */
export function Connect({ label, onPress }: { label?: string; onPress: () => void }) {
  const { t } = useTranslation();
  const { colors } = useTheme();
  return (
    <Pressable
      accessibilityRole="button"
      hitSlop={6}
      onPress={onPress}
      style={({ pressed }) => [
        styles.connect,
        { backgroundColor: colors.line, opacity: pressed ? 0.6 : 1 },
      ]}
    >
      <Txt variant="small">{label ?? t("settings.providers.connect")}</Txt>
    </Pressable>
  );
}

function KeyInBrowser({ open, onClose }: { open: boolean; onClose: () => void }) {
  const { t } = useTranslation();
  return (
    <InBrowser
      {...{ open, onClose }}
      title={t("settings.providers.keyTitle")}
      body={t("settings.providers.keyBody")}
    />
  );
}

export function ProviderPage({ id }: { id: string }) {
  const { t } = useTranslation();
  const day = useDay();
  const said = useSaid();
  const standing = useStanding();
  const turn = useSwitch();
  const [asking, setAsking] = useState(false);
  const [checking, setChecking] = useState(false);
  const { value, state } = useHeld(providers);
  const provider = value?.find((one) => one.id === id);
  if (!provider) return <NotHere state={state} onRetry={() => void providers.bring()} />;
  const { lastCheckedAt, modelCount, needsKey } = provider;

  const check = async () => {
    setChecking(true);
    const done = said(await checkProvider(id));
    setChecking(false);
    const now = providers.now()?.find((one) => one.id === id);
    if (!done || !now) return;
    if (canSwitch(now)) toast(t("settings.providers.works"), true);
    else toast(standing(now));
  };
  return (
    <>
      <Group>
        <Toggle
          icon="zap"
          label={t("settings.providers.use")}
          on={provider.state === "active"}
          onChange={(on) => turn(provider, on)}
        />
      </Group>
      <Group>
        <Fact
          label={t("settings.providers.state")}
          value={provider.state === "active" ? t("settings.providers.works") : standing(provider)}
        />
        {modelCount ? (
          <Fact label={t("settings.providers.count")} value={String(modelCount)} />
        ) : null}
        {lastCheckedAt ? (
          <Fact label={t("settings.providers.checkedAt")} value={day(lastCheckedAt)} />
        ) : null}
      </Group>
      <Group>
        <Line
          here
          icon="activity"
          label={t(checking ? "settings.providers.checking" : "settings.providers.check")}
          disabled={checking}
          onPress={() => void check()}
        />
        {needsKey ? (
          <Line
            icon="key"
            label={t("settings.providers.replace")}
            onPress={() => setAsking(true)}
          />
        ) : null}
        <Line icon="trash" label={t("settings.providers.remove")} onPress={() => setAsking(true)} />
      </Group>
      <KeyInBrowser open={asking} onClose={() => setAsking(false)} />
    </>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: "row", alignItems: "center", gap: 8 },
  words: { flex: 1 },
  connect: { height: 36, justifyContent: "center", paddingHorizontal: 16, borderRadius: 18 },
});
