/** Where the demo ends: what a guest cannot do asks for an account, in a sheet over what they were doing. */
import { useSession } from "@/shared/session";
import { usePanels } from "@/shared/ui/panels";

export const askForAccount = (): void => usePanels.getState().openSheet("account");

/** True when it is a guest who asks, and then the sheet is there. */
export function needsAccount(): boolean {
  const { guest } = useSession.getState();
  if (guest) askForAccount();
  return guest;
}
