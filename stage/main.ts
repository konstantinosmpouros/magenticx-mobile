/**
 * The page the app shows: it takes the app's words, moves the character, and says
 * what the app cannot know by itself. The app's half is `AvatarStage.tsx`.
 */
import orb from "../assets/images/pet.webp";
import type { CharacterId } from "./engine/avatar";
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
    stage: {
      wish: (wish: Wish) => void;
      model: (id: CharacterId, base64: string) => void;
    };
  }
}

const say = (
  message: { type: "ready" | "tap" | "failed" } | { type: "needs" | "shown"; id: string },
) => window.ReactNativeWebView?.postMessage(JSON.stringify(message));

let solo: Solo | null = null;
let character: CharacterId | null = null;
const looks: Partial<Record<CharacterId, Look>> = {};
const PLAIN: Look = { hat: "none", glasses: "none", color: 0 };

const appear = async (id: CharacterId) => {
  await solo?.show(id);
  if (character === id) say({ type: "shown", id });
};

window.stage = {
  wish: (wish) => {
    if (!solo) return;
    if (wish.frame) solo.frame = wish.frame;
    if (wish.calm !== undefined) solo.calm = wish.calm;
    if (wish.dark !== undefined) solo.night(wish.dark);
    if (wish.heard !== undefined) solo.heard = wish.heard;
    if (wish.state) solo.setState(wish.state);
    if (wish.running !== undefined) solo.run(wish.running);
    if (wish.character) {
      character = wish.character;
      if (solo.has(character)) void appear(character);
      else say({ type: "needs", id: character });
    }
    if (wish.look && character) {
      looks[character] = wish.look;
      solo.wear(character, wish.look);
    }
  },
  model: (id, base64) => {
    if (!solo || solo.has(id)) return;
    const bytes = Uint8Array.from(atob(base64), (letter) => letter.charCodeAt(0));
    const url = URL.createObjectURL(new Blob([bytes], { type: "model/gltf-binary" }));
    solo
      .add(id, url, looks[id] ?? PLAIN)
      .then(() => (character === id ? appear(id) : undefined))
      .catch(() => say({ type: "failed" }))
      .finally(() => URL.revokeObjectURL(url));
  },
};

try {
  solo = new Solo(document.querySelector("canvas")!, orb, () => say({ type: "tap" }));
  say({ type: "ready" });
} catch {
  // No WebGL on this phone: the app shows a picture instead.
  say({ type: "failed" });
}
