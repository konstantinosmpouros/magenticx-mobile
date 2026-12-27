/** The conversations whose side ones are folded away. The phone remembers them. */
import { useEffect } from "react";

import { usePreferences } from "@/shared/preferences";
import { useWorkspace } from "@/shared/workspace";

/** The oldest are forgotten first, and so are the ones that were deleted. */
const MOST = 200;

const unfold = (id: string) => {
  const { folded, change } = usePreferences.getState();
  if (folded.includes(id)) change({ folded: folded.filter((other) => other !== id) });
};
/** Fold the ones under this conversation, or show them again. */
export const turnFold = (id: string): void => {
  const { folded, change } = usePreferences.getState();
  if (folded.includes(id)) unfold(id);
  else change({ folded: [...folded, id].slice(-MOST) });
};

export function useFolded(): string[] {
  const front = useWorkspace((work) => work.front);
  const parentId = useWorkspace(
    ({ conversations, recent }) =>
      front && (conversations[front] ?? recent.find(({ id }) => id === front))?.parentId,
  );
  // The one that is opened has to be seen in the list.
  useEffect(() => {
    if (parentId) unfold(parentId);
  }, [front, parentId]);
  return usePreferences(({ folded }) => folded);
}
