// Copied from the platform by `npm run core:sync`. Do not edit: change it there, then sync.
/**
 * Message-level API — the like/dislike feedback toggles.
 *
 * Appending and patching messages used to live here; both moved to the
 * backend-driven inference start flow (see api/inference.ts).
 */
import type { MessageOut } from "../types";
import { requestJson } from "@/core/adapters/http";
import { WireObjectSchema } from "../schemas";
import { transformMessage } from "@/core/adapters/consts";
import { MESSAGES_BASE_PATH } from "./paths";
import { i18n } from "@/core/adapters/i18n";

// Like a message
export async function likeMessage(
  userId: string,
  conversationId: string,
  messageId: string,
): Promise<MessageOut> {
  const data = await requestJson(
    `${MESSAGES_BASE_PATH}/${userId}/${conversationId}/${messageId}/like`,
    {
      method: "POST",
      csrf: true,
      schema: WireObjectSchema,
      fallbackMessage: i18n.t("common:errors.api.failedLikeMessage"),
    },
  );
  return transformMessage(data);
}

// Dislike a message
export async function dislikeMessage(
  userId: string,
  conversationId: string,
  messageId: string,
): Promise<MessageOut> {
  const data = await requestJson(
    `${MESSAGES_BASE_PATH}/${userId}/${conversationId}/${messageId}/dislike`,
    {
      method: "POST",
      csrf: true,
      schema: WireObjectSchema,
      fallbackMessage: i18n.t("common:errors.api.failedDislikeMessage"),
    },
  );
  return transformMessage(data);
}
