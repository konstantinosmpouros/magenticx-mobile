/**
 * The room a conversation leaves for the dock and for what stands over its bar. Something that
 * comes there pushes the words up softly, and they come down softly when it goes.
 *
 * The room itself is never animated: at the end of a list nobody sees it. It is given at once
 * and the list rolls to it; it is taken back only after the list has rolled out of it.
 */
import { useEffect, useEffectEvent, useRef, useState, type RefObject } from "react";
import type { FlatListInstance } from "react-native";
import { useReducedMotion } from "react-native-reanimated";

import { useDockAbove, useDockGrowth } from "@/shared/ui/dock";
import { useDockSpace } from "@/shared/ui/Screen";

/** What the phone's own rolling takes, and a little more. */
export const ROLL_MS = 350;
/** Until then the conversation is coming in, and the dock may still hold what stood over the one before. */
const OPENS_MS = 300;

type DockRoomOptions = {
  list: RefObject<FlatListInstance | null>;
  /** The end of the conversation is where the person is. */
  following: RefObject<boolean>;
  /** An answer grows into the room by itself. */
  talking: boolean;
};

export function useDockRoom({ list, following, talking }: DockRoomOptions) {
  const above = useDockAbove();
  const paddingBottom = useDockSpace(useDockGrowth());
  const [opened, setOpened] = useState(false);
  useEffect(() => {
    const timer = setTimeout(() => setOpened(true), OPENS_MS);
    return () => clearTimeout(timer);
  }, []);
  /** A conversation opens at its end, without a motion. */
  const still = useReducedMotion() || !opened;
  const [before, setBefore] = useState(above);
  /** Room nobody needs any more, until the list has left it. */
  const [held, setHeld] = useState(0);
  if (above !== before) {
    setBefore(above);
    setHeld(!still && !talking ? Math.max(0, before - above) : 0);
  }

  /** Until when. */
  const rolling = useRef(0);
  const last = useRef(above);
  useEffect(() => {
    if (last.current === above) return;
    last.current = above;
    if (!still) rolling.current = Date.now() + ROLL_MS;
  }, [above, still]);

  /** How tall the list is, and what is in it. */
  const size = useRef({ list: 0, content: 0 });
  /** The exact place: Android's own way to the end aims far past it, and so gets there in a jump. */
  const roll = (left = 0) => {
    const end = size.current.content - left - size.current.list;
    list.current?.scrollToOffset({ offset: Math.max(0, end), animated: true });
  };
  const leave = useEffectEvent(() => {
    if (following.current) roll(held);
  });
  useEffect(() => {
    if (held === 0) return;
    leave();
    const timer = setTimeout(() => setHeld(0), ROLL_MS);
    return () => clearTimeout(timer);
  }, [held]);

  return {
    paddingBottom: paddingBottom + held,
    measureContent: (height: number) => {
      size.current.content = height;
    },
    measureList: (height: number) => {
      size.current.list = height;
    },
    /** The room changes right now: the way to the end is before the eyes. */
    isRolling: () => Date.now() < rolling.current,
    /** Softly to the end. */
    roll,
  };
}
