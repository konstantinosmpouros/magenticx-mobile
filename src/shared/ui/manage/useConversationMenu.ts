/** What can be done with a conversation, from its title and from the list. */
import * as Haptics from "expo-haptics";
import { useTranslation } from "react-i18next";
import type { ViewInstance } from "react-native";

import { openMenu, type MenuItem } from "@/shared/ui/menu";
import { usePanels } from "@/shared/ui/panels";
import { toast } from "@/shared/ui/toast";
import {
  archive,
  keepPrivate,
  markUnread,
  pin,
  unarchive,
  useWorkspace,
  type SendProblem,
} from "@/shared/workspace";

import { useWayOut } from "./useWays";

type Extra = {
  /** Only inside the conversation, where Share has a button of its own. */
  onFind?: () => void;
};

export function useConversationMenu() {
  const { t } = useTranslation();
  const wayOut = useWayOut();
  return (touched: ViewInstance | null, conversationId: string, { onFind }: Extra = {}) => {
    const { recent, conversations } = useWorkspace.getState();
    const row = recent.find(({ id }) => id === conversationId);
    const opened = conversations[conversationId];
    if (!row && !opened?.saved) return;
    const { openSheet } = usePanels.getState();
    const pinned = row?.pinned === true;
    /** It stands under another, and is pinned and kept with that one. */
    const under = Boolean(row?.parentId ?? opened?.parentId);
    /** Does it, and says how it went. */
    const run = async (work: Promise<SendProblem | undefined>, done: string) => {
      const problem = await work;
      if (problem) toast(t(`manage.problem.${problem === "offline" ? "offline" : "failed"}`));
      else toast(done, true);
      return !problem;
    };
    const find: MenuItem[] = onFind
      ? [{ icon: "find", label: t("manage.find"), onPress: onFind }]
      : [];
    const bin: MenuItem = {
      ...{ icon: "trash", label: t("manage.delete"), apart: true },
      onPress: () => openSheet("delete", { conversationId }),
    };

    // It is in no list, so there is nothing to put in order: only to keep it.
    if (opened?.private)
      return openMenu(touched, [
        ...(under
          ? []
          : [
              {
                icon: "save",
                label: t("private.keep"),
                onPress: () => void run(keepPrivate(conversationId), t("private.kept")),
              } as const,
            ]),
        ...find,
      ]);
    if (opened?.archived)
      return openMenu(touched, [
        {
          icon: "unarchive",
          label: t("manage.unarchive"),
          onPress: () => void run(unarchive(conversationId), t("manage.unarchived")),
        },
        ...find,
        bin,
      ]);
    openMenu(touched, [
      {
        icon: "pen",
        label: t("manage.rename"),
        onPress: () => openSheet("rename", { conversationId }),
      },
      ...(under
        ? []
        : [
            {
              icon: pinned ? "unpin" : "pin",
              label: t(pinned ? "manage.unpin" : "manage.pin"),
              onPress: () =>
                void run(
                  pin(conversationId, !pinned),
                  t(pinned ? "manage.unpinned" : "manage.pinned"),
                ),
            } as const,
          ]),
      // While an answer is being written it has no mark to put on or take off.
      ...(row && !row.running
        ? [
            {
              icon: row.unread ? "mailOpen" : "mail",
              label: t(row.unread ? "manage.markRead" : "manage.markUnread"),
              onPress: () =>
                void run(
                  markUnread(conversationId, !row.unread),
                  t(row.unread ? "manage.markedRead" : "manage.markedUnread"),
                ),
            } as const,
          ]
        : []),
      ...(onFind
        ? find
        : [
            {
              icon: "share",
              label: t("manage.share"),
              onPress: () => openSheet("share", { conversationId }),
            } as const,
          ]),
      {
        icon: "archive",
        label: t("manage.archive"),
        onPress: () => {
          const leave = wayOut(conversationId);
          void run(archive(conversationId), t("manage.archived")).then((done) => done && leave());
        },
      },
      // Once is enough.
      ...(row?.reported
        ? []
        : [
            {
              icon: "flag",
              label: t("manage.report"),
              onPress: () => openSheet("report", { conversationId }),
            } as const,
          ]),
      bin,
    ]);
  };
}

/** Told through the finger: a hold was long enough. */
export const feelHold = (): void => {
  void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium).catch(() => undefined);
};
