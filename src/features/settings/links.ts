/** The public links the person made, and how one of them ends. */
import { z } from "zod";
import { create } from "zustand";

import {
  CONVERSATIONS_BASE_PATH,
  requestJson,
  requestVoid,
  ShareMonthsSchema,
  type ShareMonths,
  type ShareState,
} from "@/core";
import { readEnv } from "@/shared/config/env";
import { attempt, type SendProblem } from "@/shared/workspace";

import { held } from "./held";
import { monthList } from "./monthList";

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

const sharesOf = (userId: string) =>
  `${CONVERSATIONS_BASE_PATH}/${encodeURIComponent(userId)}/shares`;

const monthsOf = (userId: string, query = "") =>
  requestJson(`${sharesOf(userId)}/months${query ? `?q=${encodeURIComponent(query)}` : ""}`, {
    schema: ShareMonthsSchema,
  });

/** How many there are, for the first page of the settings. */
export const shares = held("shares", (userId) => monthsOf(userId));

const ENDED: ShareState = "ended";

/** Its groups are the ones that open, and the ones that ended. */
export const linkList = monthList<ShareMonths, MadeLink>({
  months: (query) => attempt((userId) => monthsOf(userId, query)),
  rows: ({ month, query, page, size }, state) => {
    const about = new URLSearchParams({ state, month, page: `${page}`, size: `${size}` });
    if (query) about.set("q", query);
    return attempt((userId) =>
      requestJson(`${sharesOf(userId)}?${about}`, { schema: z.array(LinkSchema) }),
    );
  },
});

/** Which of the two is in front. */
export const useLinkState = create<{ state: ShareState }>()(() => ({ state: "active" }));

export function startLinks(): void {
  useLinkState.setState({ state: "active" });
  linkList.start();
}

/** One that its list has brought. */
export const useLink = (id: string): MadeLink | undefined =>
  linkList.useNow(({ brought }) =>
    Object.values(brought)
      .flatMap(({ rows }) => rows)
      .find((link) => link.id === id),
  );

export async function endLink({ id, conversationId }: MadeLink): Promise<SendProblem | undefined> {
  const names = [conversationId, "share", id].map(encodeURIComponent).join("/");
  const { problem } = await attempt((userId) =>
    requestVoid(`${CONVERSATIONS_BASE_PATH}/${encodeURIComponent(userId)}/${names}`, {
      method: "DELETE",
    }),
  );
  if (!problem) void linkList.drop(id, ENDED);
  return problem;
}
