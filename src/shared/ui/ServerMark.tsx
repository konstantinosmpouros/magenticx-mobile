/** Whose tool it is, at a glance: the logo of its MCP server, as the platform shows it. */
import { SiteMark } from "@/shared/ui/SiteMark";

type ServerMarkProps = {
  /** The host whose picture stands for the server (`github.com`). */
  site: string;
  size: number;
};

export const ServerMark = ({ site, size }: ServerMarkProps) => (
  <SiteMark whole url={`https://${site}`} size={size} />
);
