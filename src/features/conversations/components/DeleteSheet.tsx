/** Asks once more before a conversation goes for good. */
import { usePathname, useRouter } from "expo-router";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { StyleSheet, View } from "react-native";

import { Button } from "@/shared/ui/Button";
import { Sheet, usePanels } from "@/shared/ui/panels";
import { toast } from "@/shared/ui/toast";
import { Txt } from "@/shared/ui/Txt";
import { remove, useWorkspace } from "@/shared/workspace";

export function DeleteSheet() {
  const { t } = useTranslation();
  const router = useRouter();
  const pathname = usePathname();
  const { sheet, about, closeSheet } = usePanels();
  const id = about?.conversationId ?? "";
  const title = useWorkspace((work) => work.recent.find((row) => row.id === id)?.title);
  const [going, setGoing] = useState(false);

  const go = async () => {
    setGoing(true);
    const problem = await remove(id);
    setGoing(false);
    closeSheet();
    if (problem) return toast(t(`manage.problem.${problem === "offline" ? "offline" : "failed"}`));
    // The screen may still carry the name the conversation began with.
    const open = decodeURIComponent(pathname.replace(/^\/chat\//, ""));
    if ((useWorkspace.getState().renamed[open] ?? open) === id) router.dismissTo("/");
    toast(t("manage.deleted"), true);
  };
  return (
    <Sheet open={sheet === "delete"} title={t("manage.deleteTitle")} onClose={closeSheet}>
      <Txt color="muted" style={styles.words}>
        {t("manage.deleteBody", { title: title || t("chats.untitled") })}
      </Txt>
      <View style={styles.row}>
        <Button quiet label={t("manage.keep")} onPress={closeSheet} />
        <Button label={t("manage.delete")} disabled={going} onPress={() => void go()} />
      </View>
    </Sheet>
  );
}

const styles = StyleSheet.create({
  words: { paddingHorizontal: 10 },
  row: { flexDirection: "row", gap: 10, paddingTop: 20 },
});
