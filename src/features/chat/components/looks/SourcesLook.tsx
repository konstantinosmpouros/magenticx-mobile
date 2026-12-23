/** The pages an answer stands on. */
import { use } from "react";
import { useTranslation } from "react-i18next";

import type { AgentMessage } from "@/shared/workspace";

import { Sources } from "../../hooks/useSources";
import { SourceRows } from "../SourceRows";
import { sourcesOf } from "../SourcesLine";
import { Part, Parts } from "./Part";

export function SourcesLook({ message, ids }: { message?: AgentMessage; ids?: string[] }) {
  const { t } = useTranslation();
  const registry = use(Sources);
  const { cited, more } = ids
    ? { cited: ids.flatMap((id) => registry.get(id) ?? []), more: [] }
    : message
      ? sourcesOf(message, registry)
      : { cited: [], more: [] };
  return (
    <Parts>
      {cited.length > 0 ? <SourceRows sources={cited} /> : null}
      {more.length > 0 ? (
        <Part title={cited.length > 0 ? t("sources.more") : undefined}>
          <SourceRows sources={more} />
        </Part>
      ) : null}
    </Parts>
  );
}
