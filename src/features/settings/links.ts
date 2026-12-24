/** The public links the person made, and how one of them ends. */
import { z } from "zod";

import { CONVERSATIONS_BASE_PATH, requestJson, requestVoid } from "@/core";
import { readEnv } from "@/shared/config/env";
import { attempt, type SendProblem } from "@/shared/workspace";

import { held } from "./held";

/** The platform keeps its times in UTC, and does not always say so. */
const WhenSchema = z
  .string()
  .transform((said) => new Date(/(Z|[+-]\d\d:\d\d)$/.test(said) ? said : `${said}Z`));

const LinkSchema = z
  .object({
    ...{ id: z.string(), conversationId: z.string(), shareUrl: z.string() },
    shareMode: z.enum(["full", "branch", "message"]).catch("branch"),
    title: z.string().nullish(),
    // One it does not know is not said to work.
    status: z.enum(["active", "expired", "revoked"]).catch("expired"),
    expiresAt: WhenSchema.nullish(),
    createdAt: WhenSchema,
  })
  .transform(({ shareUrl, title, ...rest }) => ({
    ...rest,
    title: title ?? "",
    url: new URL(shareUrl, readEnv().apiUrl).toString(),
  }));
export type MadeLink = z.output<typeof LinkSchema>;

const PAGE = 50;
/** Nobody reads further back on a phone. */
const MOST_PAGES = 4;

export const links = held("links", async (userId) => {
  const all: MadeLink[] = [];
  for (let page = 1; page <= MOST_PAGES; page += 1) {
    const some = await requestJson(
      `${CONVERSATIONS_BASE_PATH}/${encodeURIComponent(userId)}/shares?page=${page}&size=${PAGE}`,
      { schema: z.array(LinkSchema) },
    );
    all.push(...some.filter(({ id }) => !all.some((known) => known.id === id)));
    if (some.length < PAGE) break;
  }
  return all;
});

export async function endLink({ id, conversationId }: MadeLink): Promise<SendProblem | undefined> {
  const names = [conversationId, "share", id].map(encodeURIComponent).join("/");
  const { problem } = await attempt((userId) =>
    requestVoid(`${CONVERSATIONS_BASE_PATH}/${encodeURIComponent(userId)}/${names}`, {
      method: "DELETE",
    }),
  );
  if (problem) return problem;
  links.change((all) => all.map((one) => (one.id === id ? { ...one, status: "revoked" } : one)));
}
