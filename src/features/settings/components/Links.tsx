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

import { endLink, linkList, useLink, useLinkState, type MadeLink } from "../links";
import { Months } from "./Months";
import type { Go } from "./pages";
import { Ask, Fact, Group, Line, NotHere, Note, useDay, useSaid } from "./parts";
import { SearchField } from "./SearchField";
import { Tabs } from "./Tabs";

const STATES = ["active", "ended"] as const;

export function Links({ go }: { go: Go }) {
  const { t } = useTranslation();
  const day = useDay();
  const { query, state, months } = linkList.useNow();
  const front = useLinkState((now) => now.state);
  if (!months) return <NotHere state={state} onRetry={linkList.again} />;
  const total = { active: months.activeTotal, ended: months.endedTotal };
  if (!query && total.active + total.ended === 0) return <Note>{t("settings.links.empty")}</Note>;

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
  const nothing = query ? "settings.months.none" : `settings.links.no_${front}`;
  return (
    <>
      <SearchField label={t("settings.links.search")} before={query} onSearch={linkList.search} />
      <Tabs
        value={front}
        options={STATES.map((id) => ({
          id,
          label: t(`settings.links.tab_${id}`, { total: total[id] }),
        }))}
        onChange={(next) => useLinkState.setState({ state: next })}
      />
      {months[front].length === 0 ? <Note>{t(nothing)}</Note> : null}
      <Months list={linkList} months={months[front]} group={front} draw={line} />
      {front === "active" && !query ? <Note>{t("settings.links.note")}</Note> : null}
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
  const link = useLink(id);
  // It has just ended, and the page is on its way back.
  if (!link) return null;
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
