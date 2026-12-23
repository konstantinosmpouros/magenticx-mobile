/** A public link to a conversation. Nothing is public before the person has read what the link shows and made it. */
import * as Clipboard from "expo-clipboard";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { Platform, Share, StyleSheet, View } from "react-native";

import { radius } from "@/shared/theme/tokens";
import { useTheme } from "@/shared/theme/useTheme";
import { Button } from "@/shared/ui/Button";
import { Sheet, usePanels, type PanelSubject } from "@/shared/ui/panels";
import { Txt } from "@/shared/ui/Txt";
import { share, type SendProblem, type SharedLink } from "@/shared/workspace";

export function ShareSheet() {
  const { t } = useTranslation();
  const { sheet, about, closeSheet } = usePanels();
  return (
    <Sheet open={sheet === "share"} title={t("manage.share")} onClose={closeSheet}>
      {about ? <Link {...about} /> : null}
    </Sheet>
  );
}

function Link({ conversationId, messageId }: PanelSubject) {
  const { t, i18n } = useTranslation();
  const { colors } = useTheme();
  const [link, setLink] = useState<SharedLink | null>(null);
  const [problem, setProblem] = useState<SendProblem | null>(null);
  const [making, setMaking] = useState(false);
  const [copied, setCopied] = useState(false);

  const make = async () => {
    setMaking(true);
    setProblem(null);
    const outcome = await share(conversationId, messageId);
    setMaking(false);
    if (outcome.done) setLink(outcome.done);
    else setProblem(outcome.problem ?? "failed");
  };
  if (!link)
    return (
      <>
        <Txt color="muted" style={styles.words}>
          {t(messageId ? "share.upTo" : "share.whole")}
        </Txt>
        {problem ? (
          <Txt variant="small" accessibilityLiveRegion="polite" style={styles.words}>
            {t(problem === "failed" ? "manage.problem.failed" : `chat.problem.${problem}`)}
          </Txt>
        ) : null}
        <View style={styles.row}>
          <Button
            label={t(making ? "share.making" : "share.make")}
            disabled={making}
            onPress={() => void make()}
          />
        </View>
      </>
    );
  const { url, until } = link;
  return (
    <>
      <View style={[styles.link, { backgroundColor: colors.soft }]}>
        <Txt variant="small" selectable numberOfLines={2}>
          {url}
        </Txt>
      </View>
      {until ? (
        <Txt variant="small" color="muted" style={styles.words}>
          {t("share.until", {
            date: until.toLocaleDateString(i18n.language, { day: "numeric", month: "long" }),
          })}
        </Txt>
      ) : null}
      <View style={styles.row}>
        <Button
          quiet
          icon={copied ? "check" : "copy"}
          label={t(copied ? "actions.copied" : "actions.copy")}
          onPress={() => void Clipboard.setStringAsync(url).then(() => setCopied(true))}
        />
        <Button
          icon="share"
          label={t("share.send")}
          onPress={() =>
            // Only iPhone takes an address as one; both take it as words.
            void Share.share(Platform.OS === "ios" ? { url } : { message: url }).catch(
              () => undefined,
            )
          }
        />
      </View>
    </>
  );
}

const styles = StyleSheet.create({
  words: { paddingHorizontal: 10, paddingTop: 8 },
  link: { padding: 16, borderRadius: radius.inner },
  row: { flexDirection: "row", gap: 10, paddingTop: 20 },
});
