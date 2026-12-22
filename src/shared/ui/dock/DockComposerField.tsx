/** The dock as a composer: where you write to the agent. Speaking is the pet, beside it. */
import { useEffect, useRef } from "react";
import { useTranslation } from "react-i18next";
import { Pressable, StyleSheet, TextInput, type TextInputInstance } from "react-native";
import Animated, { FadeIn, FadeOut } from "react-native-reanimated";

import { useDraftFiles } from "@/shared/attachments";
import { typography } from "@/shared/theme/tokens";
import { useTheme } from "@/shared/theme/useTheme";
import { Icon } from "@/shared/ui/Icon";
import { usePanels } from "@/shared/ui/panels";

import type { DockComposer } from "./dockStore";
import { DOCK_HEIGHT } from "./geometry";

const SEND = 40;

type Rect = { left: number; width: number; top: number };

export function DockComposerField({ composer, rect }: { composer: DockComposer; rect: Rect }) {
  const { t } = useTranslation();
  const { mode, colors } = useTheme();
  const field = useRef<TextInputInstance>(null);
  /** The field keeps its own text: written back into it at every letter, fast typing loses some. */
  const draft = useRef("");
  const files = useDraftFiles((chosen) => chosen.files);
  const clearFiles = useDraftFiles((chosen) => chosen.clear);
  const openSheet = usePanels((panels) => panels.openSheet);
  // They belong to this draft, and leave with it.
  useEffect(() => clearFiles, [clearFiles]);
  // The button is always there and always answers: with nothing chosen or written yet, it opens the field.
  const { onStop } = composer;
  const send = () => {
    if (onStop) return;
    const text = draft.current.trim();
    if (!text && files.length === 0) return field.current?.focus();
    draft.current = "";
    field.current?.clear();
    clearFiles();
    composer.onSend(text, files);
  };
  return (
    <Animated.View
      entering={FadeIn.delay(220).duration(200)}
      exiting={FadeOut.duration(80)}
      style={[styles.row, rect]}
    >
      {composer.wordsOnly ? null : (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={t("attach.open")}
          onPress={() => openSheet("attach")}
          hitSlop={6}
          style={({ pressed }) => [styles.plus, { opacity: pressed ? 0.6 : 1 }]}
        >
          <Icon name="plus" color={colors.onInk} />
        </Pressable>
      )}
      <TextInput
        ref={field}
        accessibilityLabel={composer.placeholder}
        placeholder={composer.placeholder}
        placeholderTextColor={colors.line}
        // On Android this fills the selection, so the text's own colour would hide the text.
        selectionColor={colors.muted}
        cursorColor={colors.onInk}
        selectionHandleColor={colors.onInk}
        onChangeText={(text) => {
          draft.current = text;
        }}
        onSubmitEditing={send}
        keyboardAppearance={mode}
        returnKeyType="send"
        submitBehavior="submit"
        maxFontSizeMultiplier={1.3}
        style={[
          typography.body,
          styles.input,
          composer.wordsOnly && styles.alone,
          { color: colors.onInk },
        ]}
      />
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={t(onStop ? "chat.stop" : "chat.send")}
        onPress={onStop ?? send}
        hitSlop={8}
        style={({ pressed }) => [
          styles.send,
          { backgroundColor: colors.onInk, opacity: pressed ? 0.6 : 1 },
        ]}
      >
        <Icon name={onStop ? "stop" : "send"} color={colors.ink} />
      </Pressable>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  row: { position: "absolute", height: DOCK_HEIGHT, flexDirection: "row", alignItems: "center" },
  input: {
    flex: 1,
    minWidth: 0,
    height: DOCK_HEIGHT,
    paddingLeft: 4,
    lineHeight: undefined,
    outlineWidth: 0,
  },
  alone: { paddingLeft: 24 },
  plus: {
    width: SEND,
    height: SEND,
    marginLeft: 9,
    alignItems: "center",
    justifyContent: "center",
  },
  send: {
    width: SEND,
    height: SEND,
    borderRadius: SEND / 2,
    marginRight: 11,
    alignItems: "center",
    justifyContent: "center",
  },
});
