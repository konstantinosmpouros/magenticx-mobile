/** The person's MCP servers, to say whose a tool is: most of them keep the name they have there (`get_me`). */
import { createContext, useEffect, useState } from "react";

import { findMcpToolOrigin, getMcpServers } from "@/core";
import { useSession } from "@/shared/session";

import type { ServerOf } from "../steps";

type Servers = Awaited<ReturnType<typeof getMcpServers>>;

export const ServerNames = createContext<ServerOf>(() => null);

export function useServers(): ServerOf {
  const userId = useSession((session) => session.user?.id);
  const [known, setKnown] = useState<{ userId: string; servers: Servers } | null>(null);
  useEffect(() => {
    if (!userId) return;
    let here = true;
    // Not known: a tool then has only its own name.
    getMcpServers(userId).then(
      (servers) => here && setKnown({ userId, servers }),
      () => undefined,
    );
    return () => {
      here = false;
    };
  }, [userId]);
  const servers = known?.userId === userId ? known?.servers : null;
  return (name) => findMcpToolOrigin(name, servers);
}
