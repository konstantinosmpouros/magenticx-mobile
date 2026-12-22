/** What the app asks the platform about the person's work, through the platform's own calls. */
import {
  CATALOG_BASE_PATH,
  requestJson,
  startInference,
  transformAgent,
  WireObjectArraySchema,
  type InferenceStartResponse,
} from "@/core";
import type { PickedFile } from "@/shared/attachments";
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
  /** Where it goes: after this message of this conversation. A new conversation has neither. */
  after?: { conversationId: string; messageId: string };
};

/** Send the person's message. The platform keeps it and starts the answer. */
export async function sendMessage(
  userId: string,
  { agentId, text, files, spoken, after }: Outgoing,
): Promise<InferenceStartResponse> {
  const attachments = await Promise.all(
    files.map(async ({ uri, name, mime }) => ({
      name,
      mime: mime ?? "application/octet-stream",
      dataB64: await readBase64(uri),
    })),
  );
  return startInference(userId, {
    ...(after
      ? { mode: "send", conversationId: after.conversationId, parentMessageId: after.messageId }
      : { mode: "new", isPrivate: false }),
    agentId,
    message: {
      ...{ sender: "user", content: text, attachments, parentMessageId: after?.messageId },
      ...(spoken ? { effort: "none" } : {}),
    },
  });
}

export function problemOf(error: unknown): SendProblem {
  if (error instanceof OfflineError) return "offline";
  if (!(error instanceof ApiError)) return "failed";
  if (error.code?.startsWith("provider_")) return "provider";
  if (error.status === 429) return "limit";
  return error.status === 409 ? "busy" : "failed";
}
