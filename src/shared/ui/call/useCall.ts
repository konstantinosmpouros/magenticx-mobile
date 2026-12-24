/**
 * A spoken conversation on a screen: the session, and the same two controls at the
 * bottom whoever's face is above them. Voice and avatar differ in nothing else.
 */
import { useRouter } from "expo-router";
import { useTranslation } from "react-i18next";

import type { CompanionState } from "@/core";
import { useDock, type PetSpot } from "@/shared/ui/dock";
import { useVoiceSession, voiceLevel, type VoicePhase } from "@/shared/voice";
import { useWorkspace } from "@/shared/workspace";

const MOODS: Record<VoicePhase, CompanionState> = {
  opening: "idle",
  listening: "listening",
  thinking: "thinking",
  speaking: "speaking",
  waiting: "idle",
};

type Face = {
  /** The conversation it was opened from, which it goes on with. */
  conversationId?: string;
  /** Who is seen speaking. */
  name: string;
  /** Where the pet goes in, when somebody else is seen instead of it. */
  spot?: PetSpot;
};

export function useCall({ conversationId, name, spot }: Face) {
  const { t } = useTranslation();
  const router = useRouter();
  const voice = useVoiceSession(conversationId);
  const { phase, problem, toggleMute, interrupt } = voice;
  const here = useWorkspace((work) =>
    voice.conversationId ? (work.renamed[voice.conversationId] ?? voice.conversationId) : null,
  );
  const waiting = useWorkspace((work) =>
    work.waiting.find((item) => item.conversationId === here && !item.sending),
  );
  /** The conversation it goes on with is a private one, or the one it is about to begin. */
  const secret = useWorkspace((work) =>
    here ? work.conversations[here]?.private === true : work.hidden,
  );
  const deaf = problem === "microphone";
  const off = voice.muted || deaf;
  // An answer goes on in silence too: only the person is not heard.
  const muted = voice.muted && phase === "listening";
  const state: CompanionState = muted ? "muted" : MOODS[phase];
  const busy = phase === "thinking" || phase === "speaking";
  const line = t(`voice.${deaf ? "silent" : muted ? "muted" : phase}`);

  const end = () => {
    // What began here by voice is now a conversation, and it opens to be read.
    if (here && voice.began) router.replace(`/chat/${here}`);
    else if (router.canGoBack()) router.back();
    else router.replace("/");
  };
  useDock({
    shape: spot ? "inside" : "call",
    mode: spot ? "avatar" : "voice",
    actions: {
      left: {
        label: t(voice.muted ? "voice.unmute" : "voice.mute"),
        icon: off ? "micOff" : "mic",
        caption: t(off ? "voice.micOff" : "voice.micOn"),
        quiet: off,
        level: voiceLevel,
        onPress: toggleMute,
      },
      right: {
        ...{ label: t("voice.end"), icon: "close", caption: t("voice.end"), quiet: true },
        onPress: end,
      },
    },
    pet:
      busy && !spot
        ? { state, label: t("voice.interrupt"), onPress: interrupt }
        : { state, label: name, spot },
    hint: phase === "speaking" ? t("voice.interrupt") : undefined,
  });
  return { state, line, secret, words: voice.words, problem, waiting, busy, interrupt };
}

export type Call = ReturnType<typeof useCall>;
