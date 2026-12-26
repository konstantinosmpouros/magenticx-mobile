/**
 * Offers notifications once, while the person waits for an answer they asked for: the moment
 * they are of use. Android shows its own question only after a yes here, because it takes a
 * no for good.
 */
import { useEffect, useEffectEvent } from "react";
import { useTranslation } from "react-i18next";
import { StyleSheet, View } from "react-native";

import { usePreferences } from "@/shared/preferences";
import {
  allowNotifications,
  canBeTold,
  readNotifications,
  readPermission,
  tellsAnything,
} from "@/shared/push";
import { useSession } from "@/shared/session";
import { Button } from "@/shared/ui/Button";
import { Sheet, usePanels } from "@/shared/ui/panels";
import { Txt } from "@/shared/ui/Txt";
import { attempt, useWorkspace } from "@/shared/workspace";

/** The answer has begun and the eye is free. */
const AFTER_MS = 1200;

export function OfferSheet() {
  const { t } = useTranslation();
  const open = usePanels((panels) => panels.sheet === "notify");
  const close = usePanels((panels) => panels.closeSheet);
  const { offeredNotifications: offered, change } = usePreferences();
  const guest = useSession((session) => session.guest);
  const waits = useWorkspace(({ front, renamed, conversations }) =>
    Boolean(
      front &&
      conversations[renamed[front] ?? front]?.messages.some(
        (message) => message.role === "assistant" && message.running,
      ),
    ),
  );

  const offer = useEffectEvent(() => {
    const { sheet, menu, openSheet } = usePanels.getState();
    // Something else has the person's eye: there will be other answers.
    if (sheet || menu) return;
    change({ offeredNotifications: true });
    openSheet("notify");
  });
  useEffect(() => {
    if (!waits || offered || guest || !canBeTold()) return;
    let here = true;
    const timer = setTimeout(async () => {
      if ((await readPermission()) !== "askable") return;
      const { done } = await attempt(readNotifications);
      if (here && done && tellsAnything(done)) offer();
    }, AFTER_MS);
    return () => {
      here = false;
      clearTimeout(timer);
    };
  }, [waits, offered, guest]);

  return (
    <Sheet open={open} title={t("notifications.ask")} onClose={close}>
      <Txt color="muted" style={styles.why}>
        {t("notifications.hint")}
      </Txt>
      <View style={styles.answers}>
        <View style={styles.answer}>
          <Button
            label={t("notifications.yes")}
            onPress={() => {
              close();
              void allowNotifications();
            }}
          />
        </View>
        <View style={styles.answer}>
          <Button quiet label={t("notifications.no")} onPress={close} />
        </View>
      </View>
    </Sheet>
  );
}

const styles = StyleSheet.create({
  why: { paddingHorizontal: 10, paddingBottom: 18 },
  answers: { gap: 10 },
  answer: { flexDirection: "row" },
});
