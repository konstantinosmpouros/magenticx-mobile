/** The mark of a step: its server's logo, or an icon. One that failed or was refused says that first. */
import { Icon } from "@/shared/ui/Icon";
import { ServerMark } from "@/shared/ui/ServerMark";

import type { Step } from "../steps";

type StepMarkProps = { step: Pick<Step, "icon" | "site">; color: string };

export function StepMark({ step: { icon, site }, color }: StepMarkProps) {
  if (!icon) return null;
  return icon === "mcp" && site ? (
    <ServerMark site={site} size={18} />
  ) : (
    <Icon name={icon} size={17} color={color} />
  );
}
