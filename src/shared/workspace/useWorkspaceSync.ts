/** Keeps the person's work in step with who is signed in, and with the phone going away and coming back. */
import { useEffect } from "react";
import { AppState } from "react-native";

import { useSession } from "@/shared/session";

import { hurryFollowers } from "./follow";
import { useWorkspace } from "./useWorkspace";

export function useWorkspaceSync(): void {
  const user = useSession(({ status, user }) => (status === "signedIn" ? user?.id : undefined));
  useEffect(() => {
    if (!user) return;
    const { load, forget } = useWorkspace.getState();
    void load();
    const back = AppState.addEventListener("change", (state) => {
      if (state !== "active") return;
      hurryFollowers();
      void load();
    });
    return () => {
      back.remove();
      forget();
    };
  }, [user]);
}
