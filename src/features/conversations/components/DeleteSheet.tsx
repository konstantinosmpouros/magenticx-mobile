/** Asks once more before a conversation goes for good. */
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { StyleSheet, View } from "react-native";

import { Button } from "@/shared/ui/Button";
import { useWayOut } from "@/shared/ui/manage";
import { Sheet, usePanels } from "@/shared/ui/panels";
import { toast } from "@/shared/ui/toast";
import { Txt } from "@/shared/ui/Txt";
import { remove, useWorkspace } from "@/shared/workspace";

export function DeleteSheet() {
  const { t } = useTranslation();
  const wayOut = useWayOut();
  const { sheet, about, closeSheet } = usePanels();
  const id = about?.conversationId ?? "";
  const title = useWorkspace(
    (work) => work.recent.find((row) => row.id === id)?.title ?? work.conversations[id]?.title,
  );
  const more = useWorkspace((work) => work.recent.some((row) => row.parentId === id));
  const [going, setGoing] = useState(false);

  const go = async () => {
    const leave = wayOut(id);
    setGoing(true);
    const problem = await remove(id);
    setGoing(false);
    closeSheet();
    if (problem) return toast(t(`manage.problem.${problem === "offline" ? "offline" : "failed"}`));
    leave();
    toast(t("manage.deleted"), true);
  };
  return (
    <Sheet open={sheet === "delete"} title={t("manage.deleteTitle")} onClose={closeSheet}>
      <Txt color="muted" style={styles.words}>
        {t("manage.deleteBody", { title: title || t("chats.untitled") })}
        {more ? ` ${t("manage.deleteAside")}` : null}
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
