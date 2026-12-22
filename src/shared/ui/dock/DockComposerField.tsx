/** The dock as a composer: where you write to the agent. Speaking is the pet, beside it. */
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { Pressable, StyleSheet, TextInput } from "react-native";
import Animated, { FadeIn, FadeOut } from "react-native-reanimated";

import { TOUCH, typography } from "@/shared/theme/tokens";
import { useTheme } from "@/shared/theme/useTheme";
import { Icon } from "@/shared/ui/Icon";

import type { DockComposer } from "./dockStore";
import { DOCK_HEIGHT } from "./geometry";

type Rect = { left: number; width: number; top: number };

export function DockComposerField({ composer, rect }: { composer: DockComposer; rect: Rect }) {
  const { t } = useTranslation();
  const { colors } = useTheme();
  const [draft, setDraft] = useState("");
  const ready = draft.trim().length > 0;
  const send = () => {
    if (!ready) return;
    composer.onSend(draft.trim());
    setDraft("");
  };
  return (
    <Animated.View
      entering={FadeIn.delay(220).duration(200)}
      exiting={FadeOut.duration(80)}
      style={[styles.row, rect]}
    >
      <TextInput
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
        returnKeyType="send"
        submitBehavior="submit"
        maxFontSizeMultiplier={1.3}
        style={[typography.body, styles.input, { color: colors.onInk }]}
      />
      {ready ? (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={t("chat.send")}
          onPress={send}
          style={styles.icon}
        >
          <Icon name="send" color={colors.onInk} />
        </Pressable>
      ) : null}
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  row: { position: "absolute", height: DOCK_HEIGHT, flexDirection: "row", alignItems: "center" },
  input: { flex: 1, height: DOCK_HEIGHT, paddingLeft: 22, lineHeight: undefined, outlineWidth: 0 },
  icon: { width: TOUCH, height: TOUCH, alignItems: "center", justifyContent: "center" },
});
