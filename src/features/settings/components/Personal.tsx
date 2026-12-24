/** How the agents talk to the person, and what they remember. */
import { useState } from "react";
import { useTranslation } from "react-i18next";

import { PERSONALITY_PRESETS, type EmbeddingModelChoice } from "@/core";
import { Choice } from "@/shared/ui/Choice";
import { Row } from "@/shared/ui/Row";
import { toast } from "@/shared/ui/toast";
import { Toggle } from "@/shared/ui/Toggle";

import { useHeld } from "../held";
import { changePreferences, changeSearchModel, preferences, searchModel } from "../preferences";
import type { Go } from "./pages";
import { Ask, Group, Line, NotHere, useSaid } from "./parts";

export function Personal({ go }: { go: Go }) {
  const { t } = useTranslation();
  const said = useSaid();
  const { value, state } = useHeld(preferences);
  const search = useHeld(searchModel).value;
  if (!value) return <NotHere state={state} onRetry={() => void preferences.bring()} />;
  const change = (next: Parameters<typeof changePreferences>[0]) =>
    void changePreferences(next).then(said);
  return (
    <>
      <Group title={t("settings.personal.style")}>
        <Line
          icon="penLine"
          label={t("settings.personal.instructions")}
          line={t("settings.personal.instructionsLine")}
          now={t(
            value.customInstructions.enabled ? "settings.personal.on" : "settings.personal.off",
          )}
          onPress={() => go({ name: "instructions" })}
        />
        <Choice
          icon="smile"
          label={t("settings.personal.personality")}
          value={value.personality}
          options={PERSONALITY_PRESETS.map(({ id, label, description }) => ({
            ...{ id, label, line: description },
          }))}
          onChange={(personality) => change({ personality })}
        />
      </Group>
      <Group title={t("settings.personal.memoryTitle")}>
        <Toggle
          icon="memory"
          label={t("settings.personal.memory")}
          line={t("settings.personal.memoryLine")}
          on={value.useMemory}
          onChange={(useMemory) => change({ useMemory })}
        />
        <Toggle
          icon="clock"
          label={t("settings.personal.history")}
          line={t("settings.personal.historyLine")}
          on={value.searchPastConvs}
          onChange={(searchPastConvs) => {
            // It searches with a model: without one the switch would promise something that does not happen.
            if (searchPastConvs && search && !search.spec)
              return toast(
                t(search.providers.length ? "settings.search.first" : "settings.search.none"),
              );
            change({ searchPastConvs });
          }}
        />
        {search ? <SearchModel choice={search} /> : null}
      </Group>
    </>
  );
}

function SearchModel({ choice }: { choice: EmbeddingModelChoice }) {
  const { t } = useTranslation();
  const said = useSaid();
  const [wanted, setWanted] = useState<string | null>(null);
  const models = choice.providers.flatMap(({ name, models }) =>
    models.map((model) => ({ id: model.spec, label: model.name, line: name })),
  );
  const nameOf = (spec: string | null) => models.find(({ id }) => id === spec);
  const now = nameOf(choice.spec);

  const line = () => {
    if (!choice.spec || choice.state === "unset")
      return t(models.length ? "settings.search.choose" : "settings.search.none");
    if (choice.state === "model_unavailable") return t("settings.search.gone");
    if (choice.state !== "ready")
      return t("settings.search.paused", { name: now?.line ?? choice.provider ?? "" });
    if (choice.pendingMessages)
      return t("settings.search.reading", { count: choice.pendingMessages });
    return now ? `${now.line} · ${now.label}` : choice.spec;
  };
  if (models.length === 0)
    return <Row icon="textSearch" label={t("settings.search.title")} line={line()} />;
  const next = nameOf(wanted);
  const change = async (spec: string) => said(await changeSearchModel(spec));
  return (
    <>
      <Choice
        icon="textSearch"
        label={t("settings.search.title")}
        line={line()}
        value={choice.spec ?? ""}
        options={models}
        onChange={(spec) => {
          if (spec === choice.spec) return;
          // With nothing read before, there is nothing to read again.
          if (choice.spec) setWanted(spec);
          else void change(spec);
        }}
      />
      <Ask
        open={wanted !== null}
        title={t("settings.search.changeTitle")}
        body={t("settings.search.changeBody", { model: next?.label, provider: next?.line })}
        yes={t("settings.search.change")}
        no={t("settings.search.keep")}
        onYes={() => {
          if (wanted) void change(wanted);
          setWanted(null);
        }}
        onClose={() => setWanted(null)}
      />
    </>
  );
}
