/** Who answers. The same place and the same tap in text and in voice; only the line below it changes. */
import { useTranslation } from "react-i18next";

import { usePanels } from "@/shared/ui/panels";
import { useWorkspace } from "@/shared/workspace";

import { TitleButton } from "./TitleButton";

export function AgentTitle({ line, secret }: { line?: string; secret?: boolean }) {
  const { t } = useTranslation();
  const chosen = useWorkspace((work) => work.agents.find(({ id }) => id === work.agent));
  const state = useWorkspace((work) => work.state);
  const agent = chosen?.name ?? t("app.name");
  const openSheet = usePanels((panels) => panels.openSheet);
  return (
    <TitleButton
      name={agent}
      line={line ?? chosen?.purpose ?? (state === "ready" ? "" : t(`load.${state}`))}
      label={t("agents.current", { agent })}
      hint={t("agents.change")}
      secret={secret}
      onPress={() => openSheet("agents")}
    />
  );
}
