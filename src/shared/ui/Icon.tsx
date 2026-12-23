/** The app's icons, the platform's own ones. Always beside a label or on a labelled button. */
import Svg, { G, Mask, Path, Rect } from "react-native-svg";

import { DRAWINGS, type Drawing } from "./drawings";

/** A thumb up: the cuff at its side, and the hand. The thumb down is the same one, turned over. */
const CUFF = "M3.8 5.5H2a.8.8 0 0 0-.8.8v5.2a.8.8 0 0 0 .8.8h1.8";
const HAND =
  "M3.8 12.3V5.5L5.3 4.3V2.6C5.3 1.5 6 .9 6.8 .9C7.6 .9 8.3 1.5 8.3 2.6V5.9L10.1 6.6a.8.8 0 0 1 .5.75V11.5a.8.8 0 0 1-.8.8H3.8Z";
/** Both together: what one is asked, before an answer is good or bad. */
const PAIR = { box: "0 0 19.3 20.2", line: 1.35, gap: 1.2 };

export type IconName = keyof typeof DRAWINGS | "good" | "bad" | "opinion";

type IconProps = {
  name: IconName;
  size?: number;
  color: string;
  /** Filled in: this is the one that was chosen. */
  solid?: boolean;
};

export function Icon({ name, size = 22, color, solid = false }: IconProps) {
  const at = { width: size, height: size };
  const pen = { stroke: color, strokeLinecap: "round", strokeLinejoin: "round" } as const;

  if (name === "opinion") {
    const wide = { x: -1, y: -1, width: 21.3, height: 22.2 };
    const cut = { fill: "black", stroke: "black", strokeWidth: PAIR.line + 2 * PAIR.gap };
    return (
      <Svg {...at} viewBox={PAIR.box} fill="none">
        <Mask id="front" maskUnits="userSpaceOnUse" {...wide}>
          <Rect {...wide} fill="white" />
          <Path d={CUFF + HAND} {...cut} />
        </Mask>
        <G mask="url(#front)">
          <Path
            d={CUFF + HAND}
            {...pen}
            strokeWidth={PAIR.line}
            transform="rotate(180 9.65 10.1)"
          />
        </G>
        <Path d={CUFF + HAND} {...pen} strokeWidth={PAIR.line} />
      </Svg>
    );
  }
  if (name === "good" || name === "bad")
    return (
      <Svg {...at} viewBox="-0.7 0 13.2 13.2" fill="none">
        <Path
          d={CUFF + HAND}
          {...pen}
          strokeWidth={1.15}
          fill={solid ? color : "none"}
          transform={name === "bad" ? "rotate(180 5.9 6.6)" : undefined}
        />
      </Svg>
    );
  const { d, box = "0 0 24 24", line = 2 }: Drawing = DRAWINGS[name];
  return (
    <Svg {...at} viewBox={box} fill="none">
      <Path
        d={d}
        fill={line ? "none" : color}
        fillRule={line ? undefined : "evenodd"}
        {...(line ? { ...pen, strokeWidth: line } : null)}
      />
    </Svg>
  );
}
