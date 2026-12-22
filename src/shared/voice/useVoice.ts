/**
 * A spoken conversation with the agent.
 *
 * Every turn is an ordinary message: the platform writes down what was said, the agent
 * answers with all it has, and the answer is read out as it is written. So it is saved
 * like any other, and goes on if the phone is put away.
 *
 * One speaks at a time (`microphone.ts`). To cut in, the person touches the pet.
 */
import { getLocales } from "expo-localization";
import i18n from "i18next";
import { create } from "zustand";

import {
  answerText,
  nextSpokenPieces,
  spokenLanguageOf,
  VOICE_IDLE_MS,
  VOICE_PHRASES,
} from "@/core";
import { usePreferences } from "@/shared/preferences";
import { ApiError, OfflineError } from "@/shared/session";
import { useWorkspace, type Conversation, type WaitingItem } from "@/shared/workspace";

import { hear, speak } from "./api";
import { captionAt } from "./caption";
import { listen, mayListen, stopListening } from "./microphone";
import { createSpeaker } from "./speaker";

/** How much of one answer is read out before "the rest is in the chat", as on the platform. */
const BUDGET = 1500;
/** The time another screen has to take over before the voice stops, and before all is forgotten. */
const TAKEOVER_MS = 150;
const HANDOVER_MS = 700;
/** The room's echo of the last word is not the person. */
const ECHO_MS = 250;

/** `waiting`: the agent needs a yes or no, and that is given by hand. */
export type VoicePhase = "opening" | "listening" | "thinking" | "speaking" | "waiting";
export type VoiceProblem = "microphone" | "offline" | "provider" | "unheard" | "failed";

type Voice = {
  phase: VoicePhase;
  muted: boolean;
  /** What was just said, by either of the two. */
  words: string;
  problem: VoiceProblem | null;
  /** As it was first known here. The workspace knows the name the platform gave it. */
  conversationId: string | null;
  /** The conversation began here, by voice. */
  began: boolean;
  /**
   * A screen that talks is in front: go on, in this conversation or in a new one. It gives back
   * how to stop when it is not in front any more; the answer goes on being written. With
   * `handover`, another screen may take its place at once, and then nothing is cut short.
   */
  enter: (conversationId?: string) => (handover?: boolean) => void;
  /** Its screen is gone. Another one may take over, with another face: only then is it not the end. */
  release: () => void;
  toggleMute: () => void;
  /** Enough: stop the answer and listen. */
  interrupt: () => void;
};

/** The answer being read out. */
type Reading = {
  /** All of it that was there the last time it was looked at. */
  text: string;
  upTo: number;
  budget: number;
  first: boolean;
  /** The questions and requests already said. */
  told: Set<string>;
};

const NOTHING: Pick<Voice, "phase" | "muted" | "words" | "problem" | "conversationId" | "began"> = {
  phase: "opening",
  muted: false,
  words: "",
  problem: null,
  conversationId: null,
  began: false,
};

const APPROVAL = {
  en: "I need your approval. It is on your screen.",
  el: "Χρειάζομαι την έγκρισή σου. Είναι στην οθόνη σου.",
};

export const useVoice = create<Voice>()((set, get) => {
  /** Goes up whenever the screen comes or goes: what was asked for before is not wanted any more. */
  let visit = 0;
  let inFront = false;
  /** Goes up with every screen that takes the conversation: only the last one may end it. */
  let holder = 0;
  /** Android's own question puts the app away and back: without this it would be asked again and again. */
  let asked = false;
  let reading: Reading | null = null;
  /** What was said is being written down. */
  let hearing = false;
  let language: "el" | "en" = "en";
  let stopFollowing = () => {};
  let leaving: ReturnType<typeof setTimeout> | undefined;
  let ending: ReturnType<typeof setTimeout> | undefined;
  let idle: ReturnType<typeof setTimeout> | undefined;
  const speaker = createSpeaker((text) => speak(text, usePreferences.getState().voice));

  const work = () => useWorkspace.getState();
  const conversation = (): Conversation | undefined => {
    const { conversationId } = get();
    if (!conversationId) return undefined;
    const { renamed, conversations } = work();
    return conversations[renamed[conversationId] ?? conversationId];
  };
  const waiting = (): WaitingItem | undefined => {
    const id = conversation()?.id;
    return work().waiting.find((item) => item.conversationId === id && !item.sending);
  };
  const running = () => {
    const last = conversation()?.messages.at(-1);
    return last?.role === "assistant" && last.running;
  };
  const start = (from = 0): Reading => ({
    ...{ text: "", upTo: from, budget: BUDGET, first: true, told: new Set() },
  });

  const open = async () => {
    const mine = visit;
    set({ phase: "listening" });
    clearTimeout(idle);
    if (get().muted) return;
    // A forgotten phone must not keep listening to the room.
    idle = setTimeout(() => {
      if (get().phase === "listening" && !get().muted) get().toggleMute();
    }, VOICE_IDLE_MS);
    try {
      await listen((sound) => void heard(sound));
      if (mine !== visit || get().phase !== "listening" || get().muted) stopListening();
    } catch {
      if (mine === visit) set({ problem: "microphone" });
    }
  };

  /** Nothing is being said: what now? */
  const settle = () => {
    if (!inFront || hearing || speaker.busy() || get().phase === "listening") return;
    const item = waiting();
    if (item?.kind === "question") void open();
    else if (item) set({ phase: "waiting" });
    else if (reading) set({ phase: "thinking" });
    else void open();
  };

  const say = (text: string) => {
    if (!text.trim()) return;
    set({ phase: "speaking", problem: null });
    speaker.say(text);
  };

  /** Look at the conversation, and read out what is new in it. */
  const follow = () => {
    if (!inFront || !reading || hearing) return;
    const last = conversation()?.messages.at(-1);
    if (last?.role === "user") {
      if (!last.problem) return;
      reading = null;
      const { problem } = last;
      set({ problem: problem === "offline" || problem === "provider" ? problem : "failed" });
      return settle();
    }
    if (!last) return;
    const final = !last.running;
    const text = answerText({ timeline: last.timeline });
    // The saved answer may be put together differently: then the rest of what was heard counts.
    if (text.startsWith(reading.text.slice(0, reading.upTo))) reading.text = text;
    const item = waiting();
    // It says why it stops and asks before it does.
    const cut = nextSpokenPieces(reading.text, reading.upTo, {
      final: final || Boolean(item),
      first: reading.first,
    });
    reading.upTo = cut.spokenUpTo;
    for (const piece of cut.pieces) {
      if (reading.budget <= 0) break;
      say(piece);
      reading.first = false;
      reading.budget -= piece.length;
      if (reading.budget <= 0) say(VOICE_PHRASES.rest[language]);
    }
    if (item) tell(item);
    if (final) reading = null;
    // Answered with a finger, or on the computer: there is nothing to listen for.
    if (reading && get().phase === "listening" && item?.kind !== "question") {
      stopListening();
      set({ phase: "thinking" });
    }
    settle();
  };

  const tell = (item: WaitingItem) => {
    const question = item.kind === "question" ? item.questions[item.given.length] : undefined;
    const key = question ? `${item.id} ${question.id}` : item.id;
    if (!reading || reading.told.has(key)) return;
    reading.told.add(key);
    say(question ? [question.question, ...question.options].join("\n") : APPROVAL[language]);
  };

  const heard = async (sound: Uint8Array) => {
    const mine = visit;
    clearTimeout(idle);
    hearing = true;
    set({ phase: "thinking", problem: null });
    const problem = (error: unknown): VoiceProblem =>
      error instanceof OfflineError
        ? "offline"
        : error instanceof ApiError && error.code?.startsWith("provider_")
          ? "provider"
          : "unheard";
    let text = "";
    try {
      const now = conversation();
      text = await hear({
        ...{ sound, conversationId: now?.saved ? now.id : undefined },
        languages: [i18n.language, ...getLocales().map(({ languageTag }) => languageTag)],
      });
    } catch (error) {
      if (mine === visit) set({ problem: problem(error) });
    }
    if (mine !== visit) return;
    hearing = false;
    // A breath or a cough comes back empty.
    if (text.length < 2) return void open();
    language = spokenLanguageOf(text);
    set({ words: text });
    await answer(text);
  };

  const answer = async (text: string) => {
    const mine = visit;
    const item = waiting();
    if (item?.kind === "question") {
      const arrived = await work().answer(item.id, { selected: [], text });
      if (mine !== visit) return;
      if (!arrived) set({ problem: "failed" });
      return follow();
    }
    reading = start();
    const now = conversation();
    if (now) work().send(now.id, text, [], true);
    else set({ conversationId: work().begin(text, [], true), began: true });
    follow();
  };

  speaker.listenTo({
    onWords: (text, said) => {
      const words = captionAt(text, said);
      if (words && words !== get().words) set({ words });
    },
    onIdle: () => {
      const mine = visit;
      setTimeout(() => {
        if (mine === visit) settle();
      }, ECHO_MS);
    },
  });

  const begin = async (mine: number) => {
    const ask = !asked;
    asked = true;
    const granted = await mayListen(ask).catch(() => false);
    if (mine !== visit) return;
    if (!granted) return set({ problem: "microphone" });
    await speaker.prepare().catch(() => undefined);
    if (mine !== visit) return;
    stopFollowing = useWorkspace.subscribe(follow);
    // An answer already being written: only what comes from now on is read out.
    const last = conversation()?.messages.at(-1);
    if (!reading && last?.role === "assistant" && running())
      reading = start(answerText({ timeline: last.timeline }).length);
    if (reading) follow();
    settle();
  };

  const pause = () => {
    clearTimeout(leaving);
    visit += 1;
    inFront = false;
    hearing = false;
    clearTimeout(idle);
    stopFollowing();
    stopListening();
    speaker.silence();
    set({ phase: "opening" });
  };

  return {
    ...NOTHING,
    enter: (conversationId) => {
      clearTimeout(ending);
      clearTimeout(leaving);
      const mine = (holder += 1);
      if (inFront && !get().problem) {
        // Only the face changed. Its microphone was closed; what is being said goes on.
        if (get().phase === "listening") void open();
      } else {
        if (inFront) pause();
        visit += 1;
        inFront = true;
        set({
          ...{ phase: "opening", problem: null },
          conversationId: get().conversationId ?? conversationId ?? null,
        });
        void begin(visit);
      }
      return (handover) => {
        // The next screen may already be in front when this one says it is not.
        if (mine !== holder) return;
        if (!handover) return pause();
        clearTimeout(idle);
        stopListening();
        leaving = setTimeout(pause, TAKEOVER_MS);
      };
    },
    release: () => {
      clearTimeout(ending);
      ending = setTimeout(() => {
        if (inFront) return;
        speaker.close();
        reading = null;
        asked = false;
        set(NOTHING);
      }, HANDOVER_MS);
    },
    toggleMute: () => {
      const muted = !get().muted;
      set({ muted });
      if (get().phase !== "listening") return;
      if (!muted) return void open();
      clearTimeout(idle);
      stopListening();
    },
    interrupt: () => {
      const { phase } = get();
      if (hearing || (phase !== "speaking" && phase !== "thinking")) return;
      speaker.silence();
      const now = conversation();
      if (now && running()) work().stop(now.id);
      reading = null;
      void open();
    },
  };
});
