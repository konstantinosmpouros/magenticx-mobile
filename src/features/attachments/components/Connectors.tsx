/** The person's connectors: which of them the agents may use. */
import { useTranslation } from "react-i18next";
import { StyleSheet, View } from "react-native";

import { connectorsOf, switchConnector, useServerList } from "@/shared/servers";
import { SiteMark } from "@/shared/ui/SiteMark";
import { toast } from "@/shared/ui/toast";
import { Toggle } from "@/shared/ui/Toggle";
import { Txt } from "@/shared/ui/Txt";

export function Connectors() {
  const { t } = useTranslation();
  const list = useServerList();
  const connectors = list ? connectorsOf(list) : [];
  const change = async (id: string, on: boolean) => {
    if (!(await switchConnector(id, on))) toast(t("manage.problem.failed"));
  };
  return (
    <View style={styles.page}>
      {connectors.map(({ id, name, logoHost, url, enabled }) => {
        const site = logoHost ? `https://${logoHost}` : url;
        return (
          <Toggle
            key={id}
            icon={site ? <SiteMark whole url={site} size={26} /> : "plug"}
            label={name}
            on={enabled}
            onChange={(on) => void change(id, on)}
          />
        );
      })}
      <Txt variant="small" color="muted" style={styles.note}>
        {t(connectors.length > 0 ? "connectors.line" : "connectors.none")}
      </Txt>
    </View>
  );
}

const styles = StyleSheet.create({
  page: { paddingHorizontal: 12 },
  note: { paddingTop: 8 },
});
