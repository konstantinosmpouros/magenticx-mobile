/** The mark of a step: its server's logo, or an icon. One that failed or was refused says that first. */
import { Icon } from "@/shared/ui/Icon";
import { ServerMark } from "@/shared/ui/ServerMark";

import type { Step } from "../steps";

type StepMarkProps = { step: Pick<Step, "icon" | "site">; color: string; size?: number };

export function StepMark({ step: { icon, site }, color, size = 18 }: StepMarkProps) {
  if (!icon) return null;
  return icon === "mcp" && site ? (
    <ServerMark site={site} size={size} />
  ) : (
    <Icon name={icon} size={size - 1} color={color} />
  );
}
