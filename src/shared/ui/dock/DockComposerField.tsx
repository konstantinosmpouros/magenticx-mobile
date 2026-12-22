/** The dock as a composer: where you write to the agent. Speaking is the pet, beside it. */
import { useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { Pressable, StyleSheet, TextInput, type TextInputInstance } from "react-native";
import Animated, { FadeIn, FadeOut } from "react-native-reanimated";

import { typography } from "@/shared/theme/tokens";
import { useTheme } from "@/shared/theme/useTheme";
import { Icon } from "@/shared/ui/Icon";

import type { DockComposer } from "./dockStore";
import { DOCK_HEIGHT } from "./geometry";

const SEND = 40;

type Rect = { left: number; width: number; top: number };

export function DockComposerField({ composer, rect }: { composer: DockComposer; rect: Rect }) {
  const { t } = useTranslation();
  const { mode, colors } = useTheme();
  const field = useRef<TextInputInstance>(null);
  const [draft, setDraft] = useState("");
  // The button is always there and always answers: with nothing written yet, it opens the field.
  const send = () => {
    const text = draft.trim();
    if (!text) return field.current?.focus();
    setDraft("");
    composer.onSend(text);
  };
  return (
    <Animated.View
      entering={FadeIn.delay(220).duration(200)}
      exiting={FadeOut.duration(80)}
      style={[styles.row, rect]}
    >
      <TextInput
        ref={field}
        accessibilityLabel={composer.placeholder}
        placeholder={composer.placeholder}
        placeholderTextColor={colors.line}
        // On Android this fills the selection, so the text's own colour would hide the text.
        selectionColor={colors.muted}
        cursorColor={colors.onInk}
        selectionHandleColor={colors.onInk}
        value={draft}
        onChangeText={setDraft}
        onSubmitEditing={send}
        keyboardAppearance={mode}
        returnKeyType="send"
        submitBehavior="submit"
        maxFontSizeMultiplier={1.3}
        style={[typography.body, styles.input, { color: colors.onInk }]}
      />
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={t("chat.send")}
        onPress={send}
        hitSlop={8}
        style={({ pressed }) => [
          styles.send,
          { backgroundColor: colors.onInk, opacity: pressed ? 0.6 : 1 },
        ]}
      >
        <Icon name="send" color={colors.ink} />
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
    paddingLeft: 22,
    lineHeight: undefined,
    outlineWidth: 0,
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
