/**
 * The pet's short answer to an answer of the person: a jump for a yes, a shake of the head for
 * a no, and the word over it. Two requests can look exactly the same, and without it nobody
 * could tell that the first one was taken. Nothing waits for it: it plays on over whatever
 * comes next, on the same screen or on another.
 */
import { useEffect } from "react";
import {
  Easing,
  useSharedValue,
  withSequence,
  withSpring,
  withTiming,
} from "react-native-reanimated";
import { create } from "zustand";

const SHOWN_MS = 1100;
const UP = { duration: 130, easing: Easing.out(Easing.quad) };
const DOWN = { damping: 9, stiffness: 240, mass: 0.7 };
const TURN = { duration: 70 };

type Nod = {
  yes: boolean;
  word: string;
  /** Two in a row are two, even when they say the same. */
  count: number;
};

export const useNodStore = create<{ now: Nod | null }>()(() => ({ now: null }));
let count = 0;

export function nod(yes: boolean, word: string): void {
  useNodStore.setState({ now: { yes, word, count: (count += 1) } });
}

export function useNod() {
  const now = useNodStore((store) => store.now);
  /** 0 on its feet, 1 at the top of the jump. */
  const jump = useSharedValue(0);
  /** -1 to the left, 1 to the right. */
  const shake = useSharedValue(0);
  useEffect(() => {
    if (!now) return;
    if (now.yes) jump.set(withSequence(withTiming(1, UP), withSpring(0, DOWN)));
    else shake.set(withSequence(...[-1, 1, -0.7, 0.5, 0].map((to) => withTiming(to, TURN))));
    const timer = setTimeout(() => useNodStore.setState({ now: null }), SHOWN_MS);
    return () => clearTimeout(timer);
  }, [now, jump, shake]);
  return { now, jump, shake };
}
