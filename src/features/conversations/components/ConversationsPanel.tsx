/** Past conversations by day, with a search, a new one at the top and the person at the bottom, who opens the settings. */
import { useRouter } from "expo-router";
import { useEffect, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import {
  Pressable,
  SectionList,
  StyleSheet,
  TextInput,
  View,
  type TextInputInstance,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { nameOf, useSession } from "@/shared/session";
import { radius, spacing, typography } from "@/shared/theme/tokens";
import { useTheme } from "@/shared/theme/useTheme";
import { Face } from "@/shared/ui/Face";
import { Icon } from "@/shared/ui/Icon";
import { LoadState } from "@/shared/ui/LoadState";
import { useOpen } from "@/shared/ui/manage";
import { usePanels } from "@/shared/ui/panels";
import { Txt } from "@/shared/ui/Txt";
import { useWorkspace } from "@/shared/workspace";

import { turnFold, useFolded } from "../hooks/useFolded";
import { byDay } from "../search";
import { ConversationRow } from "./ConversationRow";

export function ConversationsPanel() {
  const { t } = useTranslation();
  const { mode, colors } = useTheme();
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const recent = useWorkspace((work) => work.recent);
  const folded = useFolded();
  const goTo = useOpen();
  const state = useWorkspace((work) => work.state);
  const more = useWorkspace((work) => work.more);
  const load = useWorkspace((work) => work.load);
  const loadMore = useWorkspace((work) => work.loadMore);
  const opened = usePanels((panels) => panels.menu);
  const closeAll = usePanels((panels) => panels.closeAll);
  const openSheet = usePanels((panels) => panels.openSheet);
  const name = useSession(nameOf);
  const [query, setQuery] = useState("");
  const field = useRef<TextInputInstance>(null);
  const searching = query.trim() !== "";

  // Work goes on elsewhere too: on the computer, or by itself.
  useEffect(() => {
    if (opened) void load();
  }, [opened, load]);
  // A search looks at the titles that are here, so it brings the rest of them, page by page.
  useEffect(() => {
    if (searching && more) void loadMore();
  }, [searching, more, loadMore]);

  const leave = () => {
    field.current?.clear();
    setQuery("");
    closeAll();
  };
  const open = (id: string) => {
    leave();
    goTo(id);
  };

  return (
    <View style={[styles.panel, { paddingTop: insets.top + 4, paddingBottom: insets.bottom + 4 }]}>
      <View style={[styles.search, { backgroundColor: colors.soft }]}>
        <Icon name="find" color={colors.muted} />
        <TextInput
          accessibilityLabel={t("chats.search")}
          // Android gives the cursor of a field that goes away to the next one it finds, also a hidden one.
          editable={opened}
          placeholder={t("chats.search")}
          placeholderTextColor={colors.muted}
          selectionColor={colors.muted}
          cursorColor={colors.ink}
          keyboardAppearance={mode}
          // It keeps its own text: written back into it at every letter, fast typing loses some.
          onChangeText={setQuery}
          ref={field}
          autoCorrect={false}
          returnKeyType="search"
          clearButtonMode="while-editing"
          maxFontSizeMultiplier={1.3}
          style={[typography.body, styles.input, { color: colors.ink }]}
        />
      </View>
      <Pressable
        accessibilityRole="button"
        onPress={() => {
          leave();
          router.dismissTo("/");
        }}
        style={({ pressed }) => [styles.button, { opacity: pressed ? 0.5 : 1 }]}
      >
        <Icon name="compose" color={colors.ink} />
        <Txt variant="label">{t("chats.new")}</Txt>
      </Pressable>
      <SectionList
        style={styles.list}
        sections={byDay(recent, query, folded)}
        keyExtractor={({ item }) => item.id}
        renderItem={({ item: line }) => (
          <ConversationRow
            {...line}
            moves={opened && line.running}
            onOpen={open}
            onFold={turnFold}
          />
        )}
        renderSectionHeader={({ section }) => (
          <Txt variant="small" color="muted" accessibilityRole="header" style={styles.day}>
            {t(`chats.${section.day}`)}
          </Txt>
        )}
        stickySectionHeadersEnabled={false}
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode="on-drag"
        showsVerticalScrollIndicator={false}
        onEndReached={() => void loadMore()}
        ListEmptyComponent={
          <View style={styles.day}>
            {state === "ready" ? (
              <Txt color="muted">{t(searching ? "chats.none" : "chats.empty")}</Txt>
            ) : (
              <LoadState state={state} onRetry={() => void load()} />
            )}
          </View>
        }
      />
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={t("chats.settings")}
        accessibilityValue={{ text: name }}
        onPress={() => openSheet("settings")}
        style={({ pressed }) => [
          styles.person,
          { backgroundColor: colors.soft, opacity: pressed ? 0.6 : 1 },
        ]}
      >
        <Face name={name} size={40} />
        <Txt variant="label" numberOfLines={1} style={styles.name}>
          {name}
        </Txt>
        <Icon name="settings" color={colors.muted} />
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  panel: { flex: 1, paddingHorizontal: spacing.md },
  search: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    height: 48,
    paddingHorizontal: 14,
    borderRadius: radius.inner,
  },
  input: { flex: 1, height: 48, lineHeight: undefined, padding: 0, outlineWidth: 0 },
  button: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    minHeight: 48,
    marginTop: 4,
    paddingHorizontal: 14,
  },
  list: { flex: 1 },
  person: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    minHeight: 60,
    marginTop: spacing.sm,
    paddingLeft: 10,
    paddingRight: 18,
    borderRadius: 30,
  },
  name: { flex: 1 },
  day: { paddingTop: 18, paddingBottom: 4, paddingHorizontal: 14 },
});
