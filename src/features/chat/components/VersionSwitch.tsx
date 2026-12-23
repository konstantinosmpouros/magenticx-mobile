/** Between what was said or answered before and after a change. */
import { useTranslation } from "react-i18next";
import { StyleSheet, View } from "react-native";

import { Txt } from "@/shared/ui/Txt";
import { useWorkspace, type Versions } from "@/shared/workspace";

import { ActionButton } from "./ActionButton";

type SwitchProps = { versions: Versions; conversationId: string };

export function VersionSwitch({ versions: { at, ids }, conversationId }: SwitchProps) {
  const { t } = useTranslation();
  const turn = useWorkspace((work) => work.turn);
  const go = (to: number) => () => turn(conversationId, ids[to]);
  return (
    <View style={styles.row}>
      <ActionButton
        icon="back"
        label={t("actions.before")}
        disabled={at === 0}
        onPress={go(at - 1)}
      />
      <Txt
        variant="small"
        color="muted"
        accessibilityLabel={t("actions.version", { number: at + 1, total: ids.length })}
      >
        {at + 1}/{ids.length}
      </Txt>
      <ActionButton
        icon="next"
        label={t("actions.after")}
        disabled={at === ids.length - 1}
        onPress={go(at + 1)}
      />
    </View>
  );
}

const styles = StyleSheet.create({ row: { flexDirection: "row", alignItems: "center" } });
