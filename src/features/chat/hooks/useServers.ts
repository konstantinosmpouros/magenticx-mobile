/** The person's MCP servers, to say whose a tool is: most of them keep the name they have there (`get_me`). */
import { createContext } from "react";

import { findMcpToolOrigin } from "@/core";
import { useServerList } from "@/shared/servers";

import type { ServerOf } from "../steps";

export const ServerNames = createContext<ServerOf>(() => null);

export function useServers(): ServerOf {
  const servers = useServerList();
  // Not known: a tool then has only its own name.
  return (name) => findMcpToolOrigin(name, servers);
}
