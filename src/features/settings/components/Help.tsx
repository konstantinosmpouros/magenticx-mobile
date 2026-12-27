/** What is written about the app, and which one this is. The phone has no shortcuts to list. */
import Constants from "expo-constants";
import { useTranslation } from "react-i18next";

import { LEGAL, openGuide, openLegal, type Legal } from "@/shared/pages";
import type { IconName } from "@/shared/ui/Icon";

import { Fact, Group, Line } from "./parts";

const ICONS: Record<Legal, IconName> = { terms: "file", privacy: "shield" };

export function Help() {
  const { t } = useTranslation();
  return (
    <>
      <Group title={t("settings.help.guide")}>
        <Line
          outside
          icon="text"
          label={t("settings.help.how")}
          line={t("settings.help.howLine")}
          onPress={openGuide}
        />
      </Group>
      <Group title={t("settings.help.legal")}>
        {LEGAL.map((page) => (
          <Line
            key={page}
            outside
            icon={ICONS[page]}
            label={t(`legal.${page}`)}
            line={t(`settings.help.${page}Line`)}
            onPress={() => openLegal(page)}
          />
        ))}
      </Group>
      <Group title={t("settings.help.app")}>
        <Fact label={t("settings.help.version")} value={Constants.expoConfig?.version ?? "–"} />
      </Group>
    </>
  );
}
