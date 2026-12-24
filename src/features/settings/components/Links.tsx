/** The conversations anyone with a link can read: which ones, for how long, and how to end that. */
import * as Clipboard from "expo-clipboard";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { Platform, Pressable, Share, StyleSheet, View } from "react-native";

import { openPage } from "@/shared/pages";
import { radius, TOUCH } from "@/shared/theme/tokens";
import { useTheme } from "@/shared/theme/useTheme";
import { Button } from "@/shared/ui/Button";
import { Icon } from "@/shared/ui/Icon";
import { toast } from "@/shared/ui/toast";
import { Txt } from "@/shared/ui/Txt";

import { useHeld } from "../held";
import { endLink, links, type MadeLink } from "../links";
import type { Go } from "./pages";
import { Ask, Fact, Group, Line, NotHere, Note, useDay, useSaid } from "./parts";

export function Links({ go }: { go: Go }) {
  const { t } = useTranslation();
  const day = useDay();
  const { value, state } = useHeld(links);
  if (!value) return <NotHere state={state} onRetry={() => void links.bring()} />;
  if (value.length === 0) return <Note>{t("settings.links.empty")}</Note>;

  const until = ({ status, expiresAt }: MadeLink) => {
    if (status === "revoked") return t("settings.links.ended");
    if (!expiresAt) return t("settings.links.always");
    const date = day(expiresAt);
    return t(status === "active" ? "settings.links.until" : "settings.links.expired", { date });
  };
  const line = (link: MadeLink) => {
    const title = link.title || t("chats.untitled");
    return (
      <Line
        key={link.id}
        label={title}
        line={`${t(`settings.links.${link.shareMode}`)} · ${until(link)}`}
        faint={link.status !== "active"}
        onPress={() => go({ name: "link", id: link.id, title })}
      />
    );
  };
  const active = value.filter(({ status }) => status === "active");
  const over = value.filter(({ status }) => status !== "active");
  return (
    <>
      <Note>{t("settings.links.note")}</Note>
      {active.length ? <Group title={t("settings.links.active")}>{active.map(line)}</Group> : null}
      {over.length ? <Group title={t("settings.links.over")}>{over.map(line)}</Group> : null}
    </>
  );
}

type LinkPageProps = { id: string; onOpen: (conversationId: string) => void; onDone: () => void };

export function LinkPage({ id, onOpen, onDone }: LinkPageProps) {
  const { t } = useTranslation();
  const { colors } = useTheme();
  const day = useDay();
  const said = useSaid();
  const [asking, setAsking] = useState(false);
  const [copied, setCopied] = useState(false);
  const { value, state } = useHeld(links);
  const link = value?.find((one) => one.id === id);
  if (!link) return <NotHere state={state} onRetry={() => void links.bring()} />;
  const { url, expiresAt, status } = link;
  const works = status === "active";

  const end = async () => {
    setAsking(false);
    if (!said(await endLink(link))) return;
    toast(t("settings.links.endDone"), true);
    onDone();
  };
  return (
    <>
      {works ? (
        <>
          <View style={[styles.link, { backgroundColor: colors.soft }]}>
            <Icon name="link" size={20} color={colors.muted} />
            <Txt selectable numberOfLines={1} style={styles.url}>
              {url.replace(/^https?:\/\//, "")}
            </Txt>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={t(copied ? "actions.copied" : "actions.copy")}
              onPress={() => void Clipboard.setStringAsync(url).then(() => setCopied(true))}
              style={({ pressed }) => [styles.copy, { opacity: pressed ? 0.5 : 1 }]}
            >
              <Icon name={copied ? "check" : "copy"} size={20} color={colors.ink} />
            </Pressable>
          </View>
          <View style={styles.send}>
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
      ) : null}
      <Group>
        <Fact label={t("settings.links.reads")} value={t(`settings.links.${link.shareMode}`)} />
        <Fact label={t("settings.links.made")} value={day(link.createdAt)} />
        {status === "revoked" ? null : (
          <Fact
            label={t("settings.links.worksUntil")}
            value={expiresAt ? day(expiresAt) : t("settings.links.noEnd")}
          />
        )}
      </Group>
      <Group>
        <Line
          icon="chat"
          label={t("settings.links.go")}
          onPress={() => onOpen(link.conversationId)}
        />
        {works ? (
          <Line icon="outside" label={t("settings.links.see")} onPress={() => openPage(url)} />
        ) : null}
      </Group>
      {works ? (
        <Group>
          <Line here icon="close" label={t("settings.links.end")} onPress={() => setAsking(true)} />
        </Group>
      ) : null}
      <Ask
        open={asking}
        title={t("settings.links.endTitle")}
        body={t("settings.links.endBody", { title: link.title || t("chats.untitled") })}
        yes={t("settings.links.endYes")}
        no={t("settings.links.endNo")}
        onYes={() => void end()}
        onClose={() => setAsking(false)}
      />
    </>
  );
}

const styles = StyleSheet.create({
  link: {
    height: 56,
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    paddingLeft: 18,
    paddingRight: 6,
    borderRadius: radius.inner,
  },
  url: { flex: 1 },
  copy: { width: TOUCH, height: TOUCH, alignItems: "center", justifyContent: "center" },
  send: { flexDirection: "row", paddingTop: 10 },
});
