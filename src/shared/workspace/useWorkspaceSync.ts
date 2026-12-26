/** Keeps the person's work in step with who is signed in, and with the phone going away and coming back. */
import { useEffect } from "react";
import { AppState } from "react-native";

import { useSession } from "@/shared/session";

import { hurryListeners } from "./listen";
import { useWorkspace } from "./useWorkspace";

/** How often it asks for answers that began elsewhere, while the app is in front. */
const LOOK_MS = 30_000;

export function useWorkspaceSync(): void {
  const user = useSession(({ status, user }) => (status === "signedIn" ? user?.id : undefined));
  useEffect(() => {
    if (!user) return;
    const { load, look, catchUp, forget } = useWorkspace.getState();
    void load();
    const back = AppState.addEventListener("change", (state) => {
      if (state !== "active") return;
      hurryListeners();
      void load();
      void catchUp();
    });
    const looking = setInterval(() => {
      if (AppState.currentState === "active") void look();
    }, LOOK_MS);
    return () => {
      clearInterval(looking);
      back.remove();
      forget();
    };
  }, [user]);
}
