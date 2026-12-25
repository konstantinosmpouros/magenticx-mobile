/** A copy of everything the person has on the platform. */
import { useState } from "react";
import { useTranslation } from "react-i18next";

import type { ExportStatus } from "@/core";
import { toast } from "@/shared/ui/toast";

import { useHeld } from "../held";
import { exportData, exports } from "../export";
import { Group, Line, NotHere, Note, useDay } from "./parts";

const HOUR = 60;
const DAY = 24 * HOUR;

export function ExportData() {
  const { t } = useTranslation();
  const day = useDay();
  const { value: status, state } = useHeld(exports);
  /** Which of the two is being made. */
  const [making, setMaking] = useState<"all" | "light" | null>(null);
  if (!status) return <NotHere state={state} onRetry={() => void exports.bring()} />;

  const limit = ({ cooldownMinutes }: ExportStatus) => {
    if (cooldownMinutes === 7 * DAY) return t("settings.export.week");
    return cooldownMinutes >= DAY
      ? t("settings.export.day", { count: Math.ceil(cooldownMinutes / DAY) })
      : t("settings.export.hour", { count: Math.ceil(cooldownMinutes / HOUR) });
  };
  const make = async (which: "all" | "light") => {
    setMaking(which);
    const done = await exportData(which === "all");
    setMaking(null);
    if (!done) toast(t("settings.export.failed"));
  };
  const line = (which: "all" | "light") => (
    <Line
      here
      icon={which === "all" ? "download" : "file"}
      label={t(`settings.export.${which}`)}
      line={t(making === which ? "settings.export.preparing" : `settings.export.${which}Line`)}
      disabled={!status.enabled || status.waits || making !== null}
      onPress={() => void make(which)}
    />
  );
  return (
    <>
      <Group>
        {line("all")}
        {line("light")}
      </Group>
      <Note>
        {!status.enabled
          ? t("settings.export.off")
          : [
              t("settings.export.note"),
              limit(status),
              ...(status.waits && status.next
                ? [
                    t("settings.export.again", {
                      date: day(status.next, { hour: "2-digit", minute: "2-digit" }),
                    }),
                  ]
                : []),
            ].join(" ")}
      </Note>
    </>
  );
}
