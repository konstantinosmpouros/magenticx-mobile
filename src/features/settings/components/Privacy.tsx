/** What the platform may do with the conversations, and a copy of all of it. */
import { useState } from "react";
import { useTranslation } from "react-i18next";

import type { ExportStatus } from "@/core";
import { toast } from "@/shared/ui/toast";
import { Toggle } from "@/shared/ui/Toggle";

import { useHeld } from "../held";
import { changePreferences, preferences } from "../preferences";
import { exportData, exports } from "../privacy";
import { Group, Line, NotHere, Note, useDay, useSaid } from "./parts";

const HOUR = 60;
const DAY = 24 * HOUR;

export function Privacy() {
  const { t } = useTranslation();
  const day = useDay();
  const said = useSaid();
  const { value, state } = useHeld(preferences);
  const status = useHeld(exports).value;
  /** Which of the two is being made. */
  const [making, setMaking] = useState<"all" | "light" | null>(null);
  if (!value) return <NotHere state={state} onRetry={() => void preferences.bring()} />;

  const limit = ({ cooldownMinutes }: ExportStatus) => {
    if (cooldownMinutes === 7 * DAY) return t("settings.privacy.week");
    return cooldownMinutes >= DAY
      ? t("settings.privacy.day", { count: Math.ceil(cooldownMinutes / DAY) })
      : t("settings.privacy.hour", { count: Math.ceil(cooldownMinutes / HOUR) });
  };
  const make = async (which: "all" | "light") => {
    setMaking(which);
    const done = await exportData(which === "all");
    setMaking(null);
    if (!done) toast(t("settings.privacy.failed"));
  };
  const line = (which: "all" | "light") => (
    <Line
      here
      icon={which === "all" ? "download" : "file"}
      label={t(`settings.privacy.${which}`)}
      line={t(making === which ? "settings.privacy.preparing" : `settings.privacy.${which}Line`)}
      disabled={!status?.enabled || status.waits || making !== null}
      onPress={() => void make(which)}
    />
  );
  return (
    <>
      <Group title={t("settings.privacy.privacy")}>
        <Toggle
          icon="shield"
          label={t("settings.privacy.improve")}
          line={t("settings.privacy.improveLine")}
          on={value.improveModel}
          onChange={(improveModel) => void changePreferences({ improveModel }).then(said)}
        />
      </Group>
      <Group title={t("settings.privacy.export")}>
        {line("all")}
        {line("light")}
      </Group>
      {status ? (
        <Note>
          {!status.enabled
            ? t("settings.privacy.off")
            : [
                t("settings.privacy.note"),
                limit(status),
                ...(status.waits && status.next
                  ? [
                      t("settings.privacy.again", {
                        date: day(status.next, { hour: "2-digit", minute: "2-digit" }),
                      }),
                    ]
                  : []),
              ].join(" ")}
        </Note>
      ) : null}
    </>
  );
}
