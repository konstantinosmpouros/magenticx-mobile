/**
 * The page the app shows: it takes the app's words, moves the character, and says
 * what the app cannot know by itself. The app's half is `AvatarStage.tsx`.
 */
import type { CharacterId } from "./engine/fluffs";
import type { AvatarState } from "./engine/poses";
import type { Look } from "./engine/wardrobe";
import type { Frame } from "../src/features/avatar/standing";
import { Solo } from "./solo";

/** What the app wants to see. Anything left out stays as it is. */
type Wish = Partial<{
  character: CharacterId;
  look: Look;
  state: AvatarState;
  heard: number;
  dark: boolean;
  calm: boolean;
  frame: Frame;
  running: boolean;
  /** Pixels per point: what this phone was found to manage. */
  sharp: number;
  /** The person looks at the others. */
  choosing: boolean;
}>;

declare global {
  interface Window {
    ReactNativeWebView?: { postMessage: (message: string) => void };
    stage: { wish: (wish: Wish) => void };
  }
}

const say = (type: "ready" | "tap" | "shown" | "sharp" | "failed", sharp?: number) =>
  window.ReactNativeWebView?.postMessage(JSON.stringify({ type, sharp }));

let solo: Solo | null = null;
let character: CharacterId | null = null;

window.stage = {
  wish: (wish) => {
    if (!solo) return;
    if (wish.sharp) solo.sharpen(wish.sharp);
    if (wish.frame) solo.stand(wish.frame);
    if (wish.calm !== undefined) solo.calm = wish.calm;
    if (wish.dark !== undefined) solo.night(wish.dark);
    if (wish.heard !== undefined) solo.hear(wish.heard);
    if (wish.state) solo.setState(wish.state);
    if (wish.running !== undefined) solo.run(wish.running);
    character = wish.character ?? character;
    if (wish.look && character) solo.wear(character, wish.look);
    if (wish.character) solo.show(wish.character);
    if (wish.choosing) solo.warm();
  },
};

try {
  solo = new Solo(document.querySelector("canvas")!, {
    tap: () => say("tap"),
    drawn: () => say("shown"),
    sharp: (perPoint) => say("sharp", perPoint),
  });
  say("ready");
} catch {
  // No WebGL on this phone: the app shows a picture instead.
  say("failed");
}
