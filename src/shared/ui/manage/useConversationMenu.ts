/** What can be done with a conversation: the same from its own top and from the list. */
import * as Haptics from "expo-haptics";
import { useTranslation } from "react-i18next";
import type { ViewInstance } from "react-native";

import { openMenu } from "@/shared/ui/menu";
import { usePanels } from "@/shared/ui/panels";
import { toast } from "@/shared/ui/toast";
import { pin, useWorkspace } from "@/shared/workspace";

type Extra = {
  /** Only inside the conversation. */
  onFind?: () => void;
};

export function useConversationMenu() {
  const { t } = useTranslation();
  return (touched: ViewInstance | null, conversationId: string, { onFind }: Extra = {}) => {
    const row = useWorkspace.getState().recent.find(({ id }) => id === conversationId);
    if (!row) return;
    const { openSheet } = usePanels.getState();
    const { pinned } = row;
    const change = async () => {
      const problem = await pin(conversationId, !pinned);
      if (problem) toast(t(`manage.problem.${problem === "offline" ? "offline" : "failed"}`));
      else toast(t(pinned ? "manage.unpinned" : "manage.pinned"), true);
    };
    openMenu(touched, [
      {
        icon: pinned ? "unpin" : "pin",
        label: t(pinned ? "manage.unpin" : "manage.pin"),
        onPress: () => void change(),
      },
      {
        icon: "pen",
        label: t("manage.rename"),
        onPress: () => openSheet("rename", { conversationId }),
      },
      {
        icon: "share",
        label: t("manage.share"),
        onPress: () => openSheet("share", { conversationId }),
      },
      ...(onFind ? [{ icon: "find", label: t("manage.find"), onPress: onFind } as const] : []),
      {
        icon: "trash",
        label: t("manage.delete"),
        apart: true,
        onPress: () => openSheet("delete", { conversationId }),
      },
    ]);
  };
}

/** Told through the finger: a hold was long enough. */
export const feelHold = (): void => {
  void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium).catch(() => undefined);
};
