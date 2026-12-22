/** The spoken conversation for as long as its screen is in front of the person. */
import { useKeepAwake } from "expo-keep-awake";
import { useIsFocused } from "expo-router";
import { useEffect, useState } from "react";
import { AppState } from "react-native";

import { useVoice } from "../useVoice";

export function useVoiceSession(conversationId?: string) {
  const voice = useVoice();
  const { enter, leave, reset } = voice;
  const focused = useIsFocused();
  const [awake, setAwake] = useState(true);
  // Talking is not touching: the screen would go dark in the middle of an answer.
  useKeepAwake();

  useEffect(() => {
    const change = AppState.addEventListener("change", (state) => {
      // "inactive" is also the moment the phone asks for the microphone.
      if (state !== "inactive") setAwake(state === "active");
    });
    return () => change.remove();
  }, []);
  useEffect(() => {
    if (!focused || !awake) return;
    void enter(conversationId);
    return leave;
  }, [focused, awake, conversationId, enter, leave]);
  useEffect(() => reset, [reset]);
  return voice;
}
