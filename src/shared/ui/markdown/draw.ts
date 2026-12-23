/** What the text itself does not know how to draw: whoever shows it says how. */
import { createContext, use, type ReactNode } from "react";

import type { ColorToken } from "@/shared/theme/tokens";

/** What the words stand on. A small box among them needs another ground, or it is not seen. */
export const Ground = createContext<ColorToken>("background");
export const useChipGround = (): ColorToken =>
  use(Ground) === "background" ? "soft" : "background";

/** How big its words are: as something to read, or as a detail of something else. */
export const WordSize = createContext<"body" | "small">("body");

/** The scheme of a link that names sources of the answer, instead of a place on the web. */
export const SOURCE = "source:";
export type SourceProps = { ids: string[]; name: string };
/** Without it they are only named. */
export const DrawSource = createContext<(source: SourceProps) => ReactNode>(({ name }) => name);

export type PictureProps = { url: string; about: string };
/** A picture of another site. Without it there is a link to it: nothing is loaded from the site by itself. */
export const DrawPicture = createContext<((picture: PictureProps) => ReactNode) | null>(null);
