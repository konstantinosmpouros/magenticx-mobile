/** When the person's phones are told of something, and which phones they are. */
import { useEffect } from "react";
import { useTranslation } from "react-i18next";
import { AppState, Linking, StyleSheet, View } from "react-native";

import { readPermission, TOLD, usePermission } from "@/shared/push";
import { radius } from "@/shared/theme/tokens";
import { useTheme } from "@/shared/theme/useTheme";
import { Button } from "@/shared/ui/Button";
import { Choice } from "@/shared/ui/Choice";
import { Row } from "@/shared/ui/Row";
import { Toggle } from "@/shared/ui/Toggle";
import { Txt } from "@/shared/ui/Txt";

import { useHeld } from "../held";
import { allowHere, changeNotifications, notifications } from "../notifications";
import { Group, NotHere, Note, useSaid } from "./parts";

const KINDS = [
  { id: "answers", icon: "chat" },
  { id: "schedules", icon: "schedule" },
  { id: "workflows", icon: "workflow" },
] as const;

export function Notifications() {
  const { t } = useTranslation();
  const said = useSaid();
  const { value, state } = useHeld(notifications);
  const permission = usePermission((phone) => phone.permission);
  useEffect(() => {
    void readPermission();
    const back = AppState.addEventListener("change", (now) => {
      if (now === "active") void readPermission();
    });
    return () => back.remove();
  }, []);

  /** With everything off there is nothing to choose, and an older platform knows no kinds. */
  const kinds = value?.push ? KINDS.filter(({ id }) => value[id]) : [];
  if (!value) return <NotHere state={state} onRetry={() => void notifications.bring()} />;
  if (!value.available) return <Note>{t("notifications.unavailable")}</Note>;
  return (
    <>
      {value.push && permission && permission !== "granted" ? (
        <Blocked refused={permission === "refused"} />
      ) : null}
      <Group>
        <Toggle
          icon="bell"
          label={t("notifications.push")}
          on={value.push}
          onChange={(on) => void changeNotifications({ push: on }).then(said)}
        />
      </Group>
      <Note>{t("notifications.hint")}</Note>
      {kinds.length > 0 ? (
        <Group title={t("notifications.what")}>
          {kinds.map(({ id, icon }) => (
            <Choice
              key={id}
              icon={icon}
              label={t(`notifications.kinds.${id}`)}
              line={t(`notifications.choices.${value[id]!}`)}
              value={value[id]!}
              options={TOLD.map((told) => ({
                id: told,
                label: t(`notifications.choices.${told}`),
              }))}
              onChange={(told) => void changeNotifications({ [id]: told }).then(said)}
            />
          ))}
        </Group>
      ) : null}
      {value.phones.length > 0 ? (
        <Group title={t("notifications.phones")}>
          {value.phones.map(({ device, system }, index) => (
            <Row
              // Two phones may be the same model, and they have no name of their own.
              key={`${index} ${device} ${system}`}
              icon="phone"
              label={device ?? system ?? t("notifications.some")}
              line={(device && system) || undefined}
            />
          ))}
        </Group>
      ) : (
        <Note>{`${t("notifications.phones")}: ${t("notifications.noPhones")}`}</Note>
      )}
    </>
  );
}

/** The account wants them and this phone does not let them through. */
function Blocked({ refused }: { refused: boolean }) {
  const { t } = useTranslation();
  const { colors } = useTheme();
  return (
    <View style={[styles.blocked, { backgroundColor: colors.soft }]}>
      <Txt variant="label">
        {t(refused ? "notifications.offTitle" : "notifications.allowTitle")}
      </Txt>
      <Txt variant="small" color="muted">
        {t(refused ? "notifications.offBody" : "notifications.allowBody")}
      </Txt>
      <View style={styles.answer}>
        <Button
          label={t(refused ? "notifications.open" : "notifications.allow")}
          onPress={() => void (refused ? Linking.openSettings() : allowHere())}
        />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  blocked: { borderRadius: radius.card, padding: 16, paddingTop: 18, gap: 4 },
  answer: { flexDirection: "row", marginTop: 10 },
});
