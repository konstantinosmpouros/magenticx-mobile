/**
 * The dock's text field. At rest it is one line: what to write, and the microphone.
 *
 * A tap opens it: the text moves up and the controls stay below it, with who it is
 * written to. The last of them is the pet, to talk instead, and it turns into the
 * button that sends as soon as there is something to send. The text field is the same
 * one all the way and only moves, or it would lose the keyboard.
 */
import { useEffect, useEffectEvent, useLayoutEffect, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { Keyboard, Pressable, StyleSheet, TextInput, type TextInputInstance } from "react-native";
import Animated, {
  Easing,
  FadeIn,
  FadeOut,
  useAnimatedStyle,
  useSharedValue,
  withTiming,
  type SharedValue,
} from "react-native-reanimated";

import { useDraftFiles } from "@/shared/attachments";
import { forgetCommand, spendCommand, useDraftCommand } from "@/shared/commands";
import { needsAccount } from "@/shared/demo";
import { typography } from "@/shared/theme/tokens";
import { useTheme } from "@/shared/theme/useTheme";
import { glideIn, useArrival } from "@/shared/ui/arrival";
import { Icon } from "@/shared/ui/Icon";
import { usePanels, type PanelSubject } from "@/shared/ui/panels";
import { Txt } from "@/shared/ui/Txt";
import { useDictation } from "@/shared/voice";
import { degrees } from "../degrees";

import { DictationLine } from "./DictationLine";
import { DockChip } from "./DockChip";
import { DockGauge } from "./DockGauge";
import type { DockComposer } from "./dockStore";
import { BUTTON, DOCK_HEIGHT, TEXT_LINE, TEXT_MOST, TEXT_TOP, type DockFrame } from "./geometry";
import { stopWriting, useBar, useWriting } from "./writing";

const MOVE = { duration: 420, easing: Easing.bezier(0.22, 1, 0.36, 1) };
/** From the bar's end to its first and last control, and from its bottom. */
const EDGE = 9;
const BELOW = (DOCK_HEIGHT - BUTTON) / 2;
/** Where the text starts: while it is written, at rest after the plus, and at rest without one. */
const TEXT_LEFT = 20;
const AFTER_PLUS = EDGE + BUTTON + 4;
const ALONE = 24;
const REST_TOP = (DOCK_HEIGHT - TEXT_LINE) / 2;
/** The sheet has to be gone before the field can have the keyboard again. */
const SHEET_GONE_MS = 480;

/** The sheets that open from the bar, and leave it open under them. */
type Opened = "agents" | "attach" | "context";

type DockTextFieldProps = {
  composer: DockComposer;
  /** The bar as it moves, and where it comes to rest. */
  frame: Readonly<SharedValue<DockFrame>>;
  target: DockFrame;
  /** 0 the last control is the pet, 1 it is a button. */
  turned: SharedValue<number>;
  button: boolean;
};

export function DockTextField({ composer, frame, target, turned, button }: DockTextFieldProps) {
  const { t } = useTranslation();
  const { mode, colors } = useTheme();
  const { onStop, wordsOnly = false, editing, aim, agent, gauge } = composer;
  const { open, dictating, text: textHeight } = useBar();
  const files = useDraftFiles((chosen) => chosen.files);
  const clearFiles = useDraftFiles((chosen) => chosen.clear);
  const { phase, start, finish, cancel } = useDictation();
  const openSheet = usePanels((panels) => panels.openSheet);
  const sheet = usePanels((panels) => panels.sheet);

  const [arrives] = useState(() => useArrival.getState().stage === "flow");
  // Straight from the logo the bar is still falling: what is in it waits until it has a place.
  const [wait] = useState(() => (Date.now() - useArrival.getState().since < 200 ? 340 : 0));
  const field = useRef<TextInputInstance>(null);
  /** The field keeps its own text: written back into it at every letter, fast typing loses some. */
  const draft = useRef("");
  /** Dictated words come from outside, so the field starts anew with them. */
  const [given, setGiven] = useState({ text: "", times: 0, focus: false });
  /** The draft that waits while a message is edited. */
  const aside = useRef<string | null>(null);
  /** The sheet that was opened from here. The bar stays open under it. */
  const from = useRef<{ name: Opened; command: unknown } | null>(null);
  const back = useWriting((writing) => writing.back);

  // The draft, its files and what is being dictated belong to this field, and leave with it.
  useEffect(
    () => () => {
      clearFiles();
      forgetCommand();
      cancel();
      stopWriting();
    },
    [clearFiles, cancel],
  );
  // Before the field is gone: after that the keyboard belongs to nobody, and Android leaves it open.
  useLayoutEffect(() => () => Keyboard.dismiss(), []);
  // Android puts the keyboard away without telling the field.
  useEffect(() => {
    const hidden = Keyboard.addListener("keyboardDidHide", () => field.current?.blur());
    return () => hidden.remove();
  }, []);
  useEffect(() => {
    const opened = from.current;
    if (sheet || !opened) return;
    from.current = null;
    const { chosen } = useDraftCommand.getState();
    // Something was chosen that needs words.
    const words = chosen !== null && chosen !== opened.command;
    if (opened.name === "attach" && !words) return useWriting.setState({ here: false });
    const timer = setTimeout(() => field.current?.focus(), SHEET_GONE_MS);
    return () => clearTimeout(timer);
  }, [sheet]);

  const openFrom = (name: Opened, about?: PanelSubject) => {
    from.current = { name, command: useDraftCommand.getState().chosen };
    useWriting.setState({ here: true });
    openSheet(name, about);
  };
  const write = (text: string) => {
    draft.current = text;
    useWriting.setState({ words: text.trim() !== "" });
  };
  /** Words from outside. */
  const put = (text: string, focus = false) => {
    write(text);
    // The field that had the keyboard is gone without a word of it.
    useWriting.setState(text ? { here: focus } : { here: focus, height: TEXT_LINE });
    setGiven(({ times }) => ({ text, times: times + 1, focus }));
  };
  const enter = useEffectEvent(() => {
    if (editing) {
      if (aside.current === null) aside.current = draft.current;
      put(editing.text, true);
    } else if (aside.current !== null) {
      put(aside.current);
      aside.current = null;
    }
  });
  const editingId = editing?.id;
  useEffect(() => {
    // The menu it was chosen from has to be gone, or the keyboard would not come.
    const timer = setTimeout(() => enter(), 0);
    return () => clearTimeout(timer);
  }, [editingId]);
  const takeBack = useEffectEvent((words: string) => {
    const now = draft.current.trim();
    put(now ? `${words}\n${now}` : words, true);
    useWriting.setState({ back: null });
  });
  useEffect(() => {
    if (back === null) return;
    const timer = setTimeout(() => takeBack(back), 0);
    return () => clearTimeout(timer);
  }, [back]);
  const send = () => {
    const text = draft.current.trim();
    const { chosen } = useDraftCommand.getState();
    if (!text && (editing || (files.length === 0 && !chosen?.alone))) return;
    if (editing) return void composer.onSend(text, []);
    if (composer.onSend(text, files) === false) return;
    spendCommand();
    write("");
    useWriting.setState({ height: TEXT_LINE });
    field.current?.clear();
    clearFiles();
  };
  const dictate = () => {
    if (needsAccount()) return;
    Keyboard.dismiss();
    void start((words) => {
      const before = draft.current.trimEnd();
      const text = before ? `${before} ${words}` : words;
      put(text);
    });
  };

  const up = useSharedValue(open ? 1 : 0);
  useEffect(() => {
    up.set(withTiming(open ? 1 : 0, MOVE));
  }, [open, up]);
  const { left, right, bottom } = target;
  const rest = bottom - DOCK_HEIGHT;
  const shift = (wordsOnly ? ALONE : AFTER_PLUS) - TEXT_LEFT;
  // Always laid out at the same corner, and moved from there with the bar's own edge.
  const moved = useAnimatedStyle(() => ({
    transform: [
      { translateX: shift * (1 - up.get()) },
      { translateY: frame.get().top - rest + (TEXT_TOP - REST_TOP) * up.get() },
    ],
  }));
  const raised = useAnimatedStyle(() => ({
    opacity: up.get(),
    transform: [{ translateY: frame.get().top - rest }],
  }));
  // Where the agent stands is where the text was: it comes once the text has gone up.
  const cleared = useAnimatedStyle(() => ({ opacity: Math.max(0, (up.get() - 0.8) * 5) }));
  const beside = useAnimatedStyle(() => ({
    transform: [{ translateX: frame.get().side - BUTTON / 2 }],
  }));
  const last = useAnimatedStyle(() => ({
    opacity: turned.get(),
    transform: [
      { scale: 0.65 + 0.35 * turned.get() },
      { rotate: degrees(-90 * (1 - turned.get())) },
    ],
  }));
  const end = open ? right - TEXT_LEFT : target.side - BUTTON / 2 - 4 - shift;
  const row = { top: bottom - BELOW - BUTTON };
  const gauged = gauge !== undefined && !editing && !dictating;
  /** For the chip, between the plus and what stands before the microphone. */
  const room = target.side - left - AFTER_PLUS - BUTTON * (gauged ? 1.5 : 1);

  return (
    <Animated.View
      // On the way in its contents come through the bar from its end: beside it, in the page's own colour, nobody sees them.
      entering={arrives ? glideIn({ x: right - left }, wait) : FadeIn.delay(220).duration(200)}
      exiting={FadeOut.duration(80)}
      pointerEvents="box-none"
      style={StyleSheet.absoluteFill}
    >
      {/* The whole bar is the field, for a finger. */}
      <Pressable
        accessible={false}
        disabled={dictating}
        onPress={() => field.current?.focus()}
        style={[
          styles.free,
          { left, width: target.side - left, top: target.top, height: bottom - target.top },
        ]}
      />
      <Animated.View
        pointerEvents={dictating ? "none" : "auto"}
        style={[
          styles.free,
          { left: left + TEXT_LEFT, top: rest + REST_TOP, width: end - left - TEXT_LEFT },
          moved,
          dictating && styles.gone,
        ]}
      >
        <TextInput
          key={given.times}
          ref={field}
          defaultValue={given.text}
          autoFocus={given.focus}
          multiline
          accessibilityLabel={composer.placeholder}
          placeholder={composer.placeholder}
          placeholderTextColor={colors.line}
          // On Android this fills the selection, so the text's own colour would hide the text.
          selectionColor={colors.muted}
          cursorColor={colors.onInk}
          selectionHandleColor={colors.onInk}
          onChangeText={write}
          onFocus={() => useWriting.setState({ here: true })}
          onBlur={() => {
            if (!from.current) useWriting.setState({ here: false });
          }}
          onContentSizeChange={({ nativeEvent }) => {
            const height = Math.ceil(nativeEvent.contentSize.height);
            useWriting.setState({ height: Math.min(TEXT_MOST, Math.max(TEXT_LINE, height)) });
          }}
          keyboardAppearance={mode}
          maxFontSizeMultiplier={1.3}
          style={[typography.body, styles.input, { color: colors.onInk, height: textHeight }]}
        />
      </Animated.View>
      {dictating ? (
        <Animated.View
          style={[styles.free, { left: left + TEXT_LEFT, top: rest + TEXT_TOP }, raised]}
        >
          <DictationLine writing={phase === "writing"} width={right - left - 2 * TEXT_LEFT} />
        </Animated.View>
      ) : null}

      {dictating || !wordsOnly ? (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={t(
            dictating ? "dictation.cancel" : editing ? "actions.leave" : "attach.open",
          )}
          onPress={dictating ? cancel : (editing?.onCancel ?? (() => openFrom("attach")))}
          hitSlop={4}
          style={({ pressed }) => [
            styles.control,
            row,
            { left: left + EDGE, opacity: pressed ? 0.6 : 1 },
          ]}
        >
          <Icon name={dictating || editing ? "close" : "plus"} color={colors.onInk} />
        </Pressable>
      ) : null}
      {editing && !dictating ? (
        <Animated.View
          pointerEvents="none"
          style={[styles.free, row, styles.what, { left: left + AFTER_PLUS }, cleared]}
        >
          <Txt variant="small" color="onInk" numberOfLines={1} maxFontSizeMultiplier={1.2}>
            {t("actions.edit")}
          </Txt>
        </Animated.View>
      ) : null}
      {(aim ?? agent) && !editing && !dictating ? (
        <Animated.View
          pointerEvents={open ? "auto" : "none"}
          accessibilityElementsHidden={!open}
          importantForAccessibility={open ? "auto" : "no-hide-descendants"}
          style={[styles.free, row, { left: left + AFTER_PLUS, maxWidth: room }, cleared]}
        >
          {aim ? (
            <DockChip
              icon={aim.icon}
              label={aim.label}
              end="close"
              spoken={t("commands.leave", { name: aim.label })}
              onPress={aim.leave}
            />
          ) : agent ? (
            <DockChip
              label={agent}
              end="chevron"
              spoken={t("agents.current", { agent })}
              hint={t("agents.change")}
              onPress={() => openFrom("agents")}
            />
          ) : null}
        </Animated.View>
      ) : null}
      {gauged ? (
        <Animated.View
          pointerEvents={open ? "auto" : "none"}
          accessibilityElementsHidden={!open}
          importantForAccessibility={open ? "auto" : "no-hide-descendants"}
          style={[styles.control, row, { left: -BUTTON }, beside, cleared]}
        >
          <DockGauge
            {...{ share: gauge.share, label: gauge.label }}
            onPress={() => openFrom("context", { conversationId: gauge.conversationId })}
          />
        </Animated.View>
      ) : null}
      {dictating ? null : (
        <Animated.View
          entering={arrives ? undefined : FadeIn.duration(200)}
          style={[styles.control, row, { left: 0 }, beside]}
        >
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={t(onStop ? "chat.stop" : "dictation.start")}
            onPress={onStop ?? dictate}
            hitSlop={{ top: 6, bottom: 6, left: 6 }}
            style={({ pressed }) => [
              styles.disc,
              onStop && { backgroundColor: colors.onInk },
              { opacity: pressed ? 0.6 : 1 },
            ]}
          >
            <Icon name={onStop ? "stop" : "dictate"} color={onStop ? colors.ink : colors.onInk} />
          </Pressable>
        </Animated.View>
      )}
      <Animated.View
        pointerEvents={button ? "auto" : "none"}
        accessibilityElementsHidden={!button}
        importantForAccessibility={button ? "auto" : "no-hide-descendants"}
        style={[styles.control, row, { left: right - DOCK_HEIGHT / 2 - BUTTON / 2 }, last]}
      >
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={t(dictating ? "dictation.done" : "chat.send")}
          disabled={phase === "writing"}
          onPress={dictating ? () => void finish() : send}
          hitSlop={8}
          style={({ pressed }) => [
            styles.disc,
            { backgroundColor: colors.onInk, opacity: pressed || phase === "writing" ? 0.6 : 1 },
          ]}
        >
          <Icon name={dictating ? "check" : "send"} color={colors.ink} />
        </Pressable>
      </Animated.View>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  free: { position: "absolute" },
  gone: { opacity: 0 },
  input: {
    // Android gives a line height of ours to words that come from outside, not to typed ones.
    lineHeight: undefined,
    padding: 0,
    paddingTop: 0,
    paddingBottom: 0,
    includeFontPadding: false,
    textAlignVertical: "top",
    outlineWidth: 0,
  },
  control: {
    position: "absolute",
    width: BUTTON,
    height: BUTTON,
    alignItems: "center",
    justifyContent: "center",
  },
  disc: {
    width: BUTTON,
    height: BUTTON,
    borderRadius: BUTTON / 2,
    alignItems: "center",
    justifyContent: "center",
  },
  what: { height: BUTTON, justifyContent: "center" },
});
