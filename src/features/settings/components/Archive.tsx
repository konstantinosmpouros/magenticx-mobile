/** The conversations that were put away: to be read again, or to go back into the list. */
import { useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import { Pressable, StyleSheet, View } from "react-native";

import { spacing, TOUCH } from "@/shared/theme/tokens";
import { useTheme } from "@/shared/theme/useTheme";
import { Button } from "@/shared/ui/Button";
import { Icon } from "@/shared/ui/Icon";
import { LoadState } from "@/shared/ui/LoadState";
import { toast } from "@/shared/ui/toast";
import { Txt } from "@/shared/ui/Txt";
import { archivedAfter, unarchive, type Archived, type Loading } from "@/shared/workspace";

export function Archive({ onOpen }: { onOpen: (id: string) => void }) {
  const { t, i18n } = useTranslation();
  const { colors } = useTheme();
  const [rows, setRows] = useState<Archived[]>([]);
  const [state, setState] = useState<Loading>("loading");
  const [more, setMore] = useState(false);

  const bring = async (known: number) => {
    const { done, problem } = await archivedAfter(known);
    if (!done) return setState(problem === "offline" ? "offline" : "failed");
    setRows((now) => [...now, ...done.rows.filter(({ id }) => !now.some((row) => row.id === id))]);
    setMore(done.more);
    setState("ready");
  };
  useEffect(() => {
    const timer = setTimeout(() => void bring(0), 0);
    return () => clearTimeout(timer);
  }, []);
  const again = () => {
    setState("loading");
    void bring(rows.length);
  };
  const giveBack = async (id: string) => {
    const problem = await unarchive(id);
    if (problem) return toast(t(`manage.problem.${problem === "offline" ? "offline" : "failed"}`));
    setRows((now) => now.filter((row) => row.id !== id));
    toast(t("manage.unarchived"), true);
  };

  return (
    <View style={styles.list}>
      {rows.map(({ id, title, at }) => (
        <View key={id} style={styles.row}>
          <Pressable
            accessibilityRole="button"
            onPress={() => onOpen(id)}
            style={({ pressed }) => [styles.words, { opacity: pressed ? 0.5 : 1 }]}
          >
            <Txt numberOfLines={1}>{title || t("chats.untitled")}</Txt>
            {at ? (
              <Txt variant="small" color="muted">
                {at.toLocaleDateString(i18n.language, {
                  day: "numeric",
                  month: "long",
                  year: "numeric",
                })}
              </Txt>
            ) : null}
          </Pressable>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={`${t("manage.unarchive")}: ${title || t("chats.untitled")}`}
            onPress={() => void giveBack(id)}
            style={({ pressed }) => [styles.back, { opacity: pressed ? 0.5 : 1 }]}
          >
            <Icon name="unarchive" color={colors.ink} />
          </Pressable>
        </View>
      ))}
      {state !== "ready" ? (
        <View style={styles.note}>
          <LoadState state={state} onRetry={again} />
        </View>
      ) : rows.length === 0 ? (
        <Txt color="muted" style={styles.note}>
          {t("settings.archiveEmpty")}
        </Txt>
      ) : more ? (
        <View style={styles.more}>
          <Button quiet label={t("settings.archiveMore")} onPress={again} />
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  list: { paddingHorizontal: 10, paddingTop: spacing.sm },
  row: { flexDirection: "row", alignItems: "center", minHeight: 60 },
  words: { flex: 1, paddingVertical: 8 },
  back: { width: TOUCH, height: TOUCH, alignItems: "center", justifyContent: "center" },
  note: { paddingVertical: spacing.md },
  more: { flexDirection: "row", paddingTop: spacing.md },
});
