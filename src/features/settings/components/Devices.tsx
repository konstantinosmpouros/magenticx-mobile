/** Every place the account is signed in, and the way out of one of them or of all. */
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { StyleSheet, View } from "react-native";

import { useTheme } from "@/shared/theme/useTheme";
import { Icon } from "@/shared/ui/Icon";
import { Row } from "@/shared/ui/Row";
import { toast } from "@/shared/ui/toast";

import { signOutEverywhere } from "../account";
import { devices, signOutDevice, type Device } from "../devices";
import { useHeld } from "../held";
import { Ask, Group, Line, Note, useDay, useSaid } from "./parts";
import { Connect } from "./Providers";

const HAND_HELD = /iPhone|iPad|Android/;

/** `onLeft`: this phone was signed out too. */
export function Devices({ onLeft }: { onLeft: () => void }) {
  const { t } = useTranslation();
  const { colors } = useTheme();
  const day = useDay();
  const said = useSaid();
  // Until the platform answers, and where it does not know the list yet, the way out of all still works.
  const { value = [] } = useHeld(devices);
  const [ending, setEnding] = useState<Device | null>(null);
  const [leaving, setLeaving] = useState(false);

  const nameOf = ({ kind, device, system, browser }: Device): string => {
    if (kind === "app") return device ?? system ?? t("settings.security.deviceSomePhone");
    if (browser && system) return t("settings.security.deviceBrowser", { browser, system });
    return browser ?? system ?? t("settings.security.deviceSomeBrowser");
  };
  const leave = async () => {
    setLeaving(false);
    if (await signOutEverywhere()) toast(t("settings.security.everywhereFailed"));
    else onLeft();
  };
  return (
    <>
      <Group title={t("settings.security.devices")}>
        {value.map((one) => (
          <View key={one.id} style={styles.row}>
            <View style={styles.words}>
              <Row
                icon={
                  <Icon
                    name={
                      one.kind === "app" || HAND_HELD.test(one.system ?? "") ? "phone" : "monitor"
                    }
                    color={colors.ink}
                  />
                }
                label={nameOf(one)}
                line={
                  one.current
                    ? t("settings.security.deviceThis")
                    : t("settings.security.deviceUsed", { date: day(one.lastSeenAt) })
                }
              />
            </View>
            {one.current ? null : (
              <Connect label={t("settings.security.deviceOut")} onPress={() => setEnding(one)} />
            )}
          </View>
        ))}
        <Line
          here
          icon="devices"
          label={t("settings.security.everywhere")}
          line={t("settings.security.everywhereLine")}
          onPress={() => setLeaving(true)}
        />
      </Group>
      <Note>{t("settings.security.everywhereNote")}</Note>
      <Ask
        open={ending !== null}
        title={t("settings.security.deviceTitle", { name: ending ? nameOf(ending) : "" })}
        body={t("settings.security.deviceBody")}
        yes={t("settings.security.deviceYes")}
        no={t("settings.security.deviceNo")}
        onYes={() => {
          if (ending) void signOutDevice(ending.id).then(said);
          setEnding(null);
        }}
        onClose={() => setEnding(null)}
      />
      <Ask
        open={leaving}
        title={t("settings.security.everywhereTitle")}
        body={t("settings.security.everywhereBody")}
        yes={t("settings.security.everywhereYes")}
        no={t("settings.security.everywhereNo")}
        onYes={() => void leave()}
        onClose={() => setLeaving(false)}
      />
    </>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: "row", alignItems: "center", gap: 8 },
  words: { flex: 1 },
});
