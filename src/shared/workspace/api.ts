/** What the app asks the platform about the person's work, through the platform's own calls. */
import { z } from "zod";

import {
  CATALOG_BASE_PATH,
  CONVERSATIONS_BASE_PATH,
  requestJson,
  startInference,
  startInferenceOrQueue,
  transformAgent,
  type EffortLevel,
  WireObjectArraySchema,
  type InferenceStartOutcome,
  type InferenceStartRequest,
  type InferenceStartResponse,
} from "@/core";
import type { PickedFile } from "@/shared/attachments";
import { readEnv } from "@/shared/config/env";
import { ApiError, OfflineError } from "@/shared/session";

import { readBase64 } from "./readFile";
import type { AgentSummary, SendProblem } from "./types";

export async function loadAgents(): Promise<AgentSummary[]> {
  const agents = await requestJson(`${CATALOG_BASE_PATH}/agents`, {
    schema: WireObjectArraySchema,
  });
  return agents
    .map((agent) => transformAgent(agent))
    .filter(({ isActive }) => isActive)
    .map(({ id, name, description }) => ({ id, name, purpose: description }));
}

type Outgoing = {
  agentId: string;
  text: string;
  files: PickedFile[];
  /** Answered without long thinking, so the first words come soon. As the platform's own voice mode. */
  spoken?: boolean;
  /** How long to think first, when the person chose it. */
  effort?: EffortLevel;
  /** Kept out of every list. Only a new conversation can be. */
  hidden?: boolean;
  command?: string;
  /** Where it goes: after this message of this conversation. A new conversation has neither. */
  after?: { conversationId: string; messageId: string };
  /** A new conversation beside this one, whose agent knows it up to this message. */
  beside?: { conversationId: string; messageId: string };
  /** The message it takes the place of. Its files stay with it. */
  edits?: { conversationId: string; messageId: string };
};

/**
 * Send the person's message. The platform keeps it and starts the answer, or lets it wait
 * for the one being written there.
 */
export async function sendMessage(
  userId: string,
  { agentId, text, files, spoken, effort, hidden, command, after, beside, edits }: Outgoing,
): Promise<InferenceStartOutcome> {
  const attachments = await Promise.all(
    (edits ? [] : files).map(async ({ uri, name, mime }) => ({
      name,
      mime: mime ?? "application/octet-stream",
      dataB64: await readBase64(uri),
    })),
  );
  const request: InferenceStartRequest = {
    ...(edits
      ? {
          mode: "edit",
          conversationId: edits.conversationId,
          targetMessageId: edits.messageId,
          keepAttachmentIds: files.map(({ id }) => id),
        }
      : after
        ? { mode: "send", conversationId: after.conversationId, parentMessageId: after.messageId }
        : { mode: "new", isPrivate: hidden === true, nestedIn: beside }),
    agentId,
    message: {
      ...{ sender: "user", content: text, attachments, parentMessageId: after?.messageId },
      ...(spoken ? { effort: "none" } : effort ? { effort } : {}),
      ...(command ? { command: { name: command } } : {}),
    },
  };
  return request.mode === "send"
    ? startInferenceOrQueue(userId, request)
    : { queued: false, response: await startInference(userId, request) };
}

/** Another answer to the same message. The one that is there stays as an earlier version. */
export const answerAgain = (
  userId: string,
  conversationId: string,
  messageId: string,
  /** The messages it answers, from the first. */
  messagePath: string[],
): Promise<InferenceStartResponse> =>
  startInference(userId, {
    mode: "retry",
    conversationId,
    targetMessageId: messageId,
    messagePath,
  });

const SharedSchema = z.object({ shareUrl: z.string(), expiresAt: z.string().nullish() });
export type SharedLink = { url: string; until: Date | null };

/** A public page with the conversation as it is now, up to this answer. */
export async function shareLine(
  userId: string,
  conversationId: string,
  messageId: string,
): Promise<SharedLink> {
  const { shareUrl, expiresAt } = await requestJson(
    `${CONVERSATIONS_BASE_PATH}/${userId}/${conversationId}/share`,
    {
      method: "POST",
      body: { messageId, mode: "branch" },
      schema: SharedSchema,
    },
  );
  // The platform keeps its times in UTC, and does not always say so.
  const until = expiresAt && (/(Z|[+-]\d\d:\d\d)$/.test(expiresAt) ? expiresAt : `${expiresAt}Z`);
  return {
    url: new URL(shareUrl, readEnv().apiUrl).toString(),
    until: until ? new Date(until) : null,
  };
}

export function problemOf(error: unknown): SendProblem {
  if (error instanceof OfflineError) return "offline";
  if (!(error instanceof ApiError)) return "failed";
  if (error.code?.startsWith("provider_")) return "provider";
  if (error.status === 429) return "limit";
  return error.status === 409 ? "busy" : "failed";
}
