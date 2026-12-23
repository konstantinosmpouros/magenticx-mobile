/** The spoken conversation for as long as its screen is in front of the person. */
import { useIsFocused } from "expo-router";
import { useEffect, useId, useState } from "react";
import { AppState } from "react-native";

import { keepAwake } from "./awake";
import { useVoice } from "./useVoice";

export function useVoiceSession(conversationId?: string) {
  const voice = useVoice();
  const { enter, release, phase, muted, problem } = voice;
  const focused = useIsFocused();
  const [awake, setAwake] = useState(true);
  /** Two faces are there at once while one takes over, so each has a name of its own. */
  const face = useId();
  // Talking is not touching: the screen would go dark in the middle of an answer. But a phone
  // that hears nobody, or waits for a finger, is a forgotten one.
  const deaf = problem === "microphone" || (muted && phase === "listening");
  const alive = focused && awake && !deaf && phase !== "waiting";
  useEffect(() => {
    keepAwake(face, alive);
    return () => keepAwake(face, false);
  }, [face, alive]);

  useEffect(() => {
    const change = AppState.addEventListener("change", (state) => {
      // "inactive" is also the moment the phone asks for the microphone.
      if (state !== "inactive") setAwake(state === "active");
    });
    return () => change.remove();
  }, []);
  useEffect(() => {
    if (!focused || !awake) return;
    const leave = enter(conversationId);
    // Put away, it is silent at once. Otherwise it may be only the face that changes.
    return () => leave(AppState.currentState === "active");
  }, [focused, awake, conversationId, enter]);
  useEffect(() => release, [release]);
  return voice;
}
