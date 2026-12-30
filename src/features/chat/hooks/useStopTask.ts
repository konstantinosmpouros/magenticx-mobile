/** Stop work in the background, and say so when it could not be. */
import { useTranslation } from "react-i18next";

import { toast } from "@/shared/ui/toast";
import { stopTask } from "@/shared/workspace";

export function useStopTask(conversationId: string, taskId: string): () => void {
  const { t } = useTranslation();
  return () =>
    void stopTask(conversationId, taskId).then((stopped) => {
      if (!stopped) toast(t("manage.problem.failed"));
    });
}
