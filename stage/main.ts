/**
 * The page the app shows: it takes the app's words, moves the character, and says
 * what the app cannot know by itself. The app's half is `AvatarStage.tsx`.
 */
import type { CharacterId } from "./engine/fluffs";
import type { AvatarState } from "./engine/poses";
import type { Look } from "./engine/wardrobe";
import { Solo, type Frame } from "./solo";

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
}>;

declare global {
  interface Window {
    ReactNativeWebView?: { postMessage: (message: string) => void };
    stage: { wish: (wish: Wish) => void };
  }
}

const say = (type: "ready" | "tap" | "shown" | "failed") =>
  window.ReactNativeWebView?.postMessage(JSON.stringify({ type }));

let solo: Solo | null = null;
let character: CharacterId | null = null;

window.stage = {
  wish: (wish) => {
    if (!solo) return;
    if (wish.frame) solo.frame = wish.frame;
    if (wish.calm !== undefined) solo.calm = wish.calm;
    if (wish.dark !== undefined) solo.night(wish.dark);
    if (wish.heard !== undefined) solo.heard = wish.heard;
    if (wish.state) solo.setState(wish.state);
    if (wish.running !== undefined) solo.run(wish.running);
    character = wish.character ?? character;
    if (wish.look && character) solo.wear(character, wish.look);
    if (wish.character) {
      solo.show(wish.character);
      say("shown");
    }
  },
};

try {
  solo = new Solo(document.querySelector("canvas")!, () => say("tap"));
  say("ready");
} catch {
  // No WebGL on this phone: the app shows a picture instead.
  say("failed");
}
