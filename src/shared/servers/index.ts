/**
 * The person's connectors: every service whose tools their agents use, let in with an account, a
 * key or nothing, from the catalogue or by its address. One is on for every agent, or for none.
 */
import { useEffect } from "react";
import { create } from "zustand";

import { getMcpServers, isConnectorSetUp, updateMcpServer, type McpServer } from "@/core";
import { useSession } from "@/shared/session";

/** They change on the computer, now and then. */
const FRESH_MS = 60_000;

type List = Awaited<ReturnType<typeof getMcpServers>>;
type Known = { userId: string; at: number; list: List };

const useKnown = create<{ known: Known | null }>()(() => ({ known: null }));

async function bring(userId: string): Promise<void> {
  const { known } = useKnown.getState();
  if (known?.userId === userId && Date.now() - known.at < FRESH_MS) return;
  const list = await getMcpServers(userId);
  if (useSession.getState().user?.id !== userId) return;
  useKnown.setState({ known: { userId, at: Date.now(), list } });
}

/** Nothing until they are here. */
export function useServerList(): List | null {
  const userId = useSession((session) => session.user?.id);
  const known = useKnown((state) => state.known);
  useEffect(() => {
    // They are asked again the next time.
    if (userId) void bring(userId).catch(() => undefined);
  }, [userId]);
  return known?.userId === userId ? (known?.list ?? null) : null;
}

/** The ones that work once they are on. What still needs a key or a sign-in is settled on the computer. */
export const connectorsOf = (list: List): McpServer[] => list.servers.filter(isConnectorSetUp);

/** On or off for every agent. Shown at once, and taken back if the platform refuses: then false. */
export async function switchConnector(id: string, enabled: boolean): Promise<boolean> {
  const { user } = useSession.getState();
  const show = (on: boolean) =>
    useKnown.setState(({ known }) =>
      known?.userId === user?.id && known
        ? {
            known: {
              ...known,
              list: {
                ...known.list,
                servers: known.list.servers.map((server) =>
                  server.id === id ? { ...server, enabled: on } : server,
                ),
              },
            },
          }
        : { known },
    );
  if (!user) return false;
  show(enabled);
  try {
    await updateMcpServer(user.id, id, { enabled });
    return true;
  } catch {
    show(!enabled);
    return false;
  }
}
