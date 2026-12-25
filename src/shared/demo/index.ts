/**
 * A look around without an account. Whether a build has it is said by `EXPO_PUBLIC_DEMO`
 * (docs/development/releasing.md).
 */
import { t } from "i18next";

import { useSession } from "@/shared/session";

import { demoPlatform } from "./platform";

export { askForAccount, needsAccount } from "./account";
export { askOf, STORIES } from "./stories";

/** Let someone in as a guest, with everything new. */
export function startDemo(): void {
  const user = { id: "guest", username: t("demo.guest") };
  useSession.getState().visit(user, demoPlatform(t("demo.agent")));
}
