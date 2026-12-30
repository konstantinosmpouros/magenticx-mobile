/**
 * What can be done with an answer, in one quiet row under it. As on the platform, the rarer things
 * are behind the dots. An answer can be several messages (`beginningOf`): asked again it is made
 * whole, from its first one, and so are its versions; the copy has the words of them all.
 */
import * as Clipboard from "expo-clipboard";
import { useRouter } from "expo-router";
import { useEffect, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { StyleSheet, View, type ViewInstance } from "react-native";

import { openMenu } from "@/shared/ui/menu";
import { usePanels } from "@/shared/ui/panels";
import { toast } from "@/shared/ui/toast";
import { useReading } from "@/shared/voice";
import { fork, rate, useWorkspace, type AgentMessage, type SendProblem } from "@/shared/workspace";

import { beginningOf, wordsOf } from "../answer";
import { ActionButton } from "./ActionButton";
import { SourcesLine } from "./SourcesLine";
import { VersionSwitch } from "./VersionSwitch";

const COPIED_MS = 1500;

type ActionsProps = {
  /** The last message of the answer. */
  message: AgentMessage;
  first: AgentMessage;
  conversationId: string;
};

export function AnswerActions({ message, first, conversationId }: ActionsProps) {
  const { t } = useTranslation();
  const router = useRouter();
  const { id, liked } = message;
  const { versions } = first;
  const retry = useWorkspace((work) => work.retry);
  /** Of a private conversation nothing goes out. */
  const secret = useWorkspace((work) => work.conversations[conversationId]?.private === true);
  const reported = useWorkspace((work) =>
    work.recent.some((row) => row.id === conversationId && row.reported),
  );
  const reading = useReading((now) => now.id === id);
  const [copied, setCopied] = useState(false);
  const thumbs = useRef<ViewInstance>(null);
  const more = useRef<ViewInstance>(null);
  // Stopped before it said anything: there is only to ask again.
  const words = wordsOf(message).trim();

  useEffect(() => {
    if (!copied) return;
    const timer = setTimeout(() => setCopied(false), COPIED_MS);
    return () => clearTimeout(timer);
  }, [copied]);

  const say = (problem: SendProblem | null | undefined) => {
    if (!problem) return;
    // A message that did not leave has its own words; the rest is about an answer.
    toast(t(problem === "failed" ? "manage.problem.failed" : `chat.problem.${problem}`));
  };
  const copy = async () => {
    const messages = useWorkspace.getState().conversations[conversationId]?.messages ?? [];
    const at = messages.findIndex((one) => one.id === id);
    const parts = at < 0 ? [message] : messages.slice(beginningOf(messages, at), at + 1);
    const all = parts.map((part) => wordsOf(part).trim());
    await Clipboard.setStringAsync(all.filter(Boolean).join("\n\n"));
    setCopied(true);
  };
  const read = () => {
    const { start, stop } = useReading.getState();
    if (reading) return stop();
    start(id, words, (problem) =>
      toast(
        t(
          problem === "offline" || problem === "provider"
            ? `voice.problem.${problem}`
            : "actions.unread",
        ),
      ),
    );
  };
  const opine = () =>
    openMenu(
      thumbs.current,
      ([true, false] as const).map((good) => ({
        icon: good ? "good" : "bad",
        label: t(good ? "actions.good" : "actions.bad"),
        chosen: liked === good,
        onPress: () => void rate(conversationId, id, good).then(say),
      })),
    );
  const branch = async () => {
    const { done, problem } = await fork(conversationId, id);
    if (!done) return say(problem);
    router.replace(`/chat/${encodeURIComponent(done)}`);
    toast(t("actions.forked"), true);
  };
  const open = () =>
    openMenu(more.current, [
      {
        icon: "share",
        label: t("actions.share"),
        onPress: () => usePanels.getState().openSheet("share", { conversationId, messageId: id }),
      },
      { icon: "fork", label: t("actions.fork"), onPress: () => void branch() },
      ...(reported
        ? []
        : [
            {
              icon: "flag",
              label: t("actions.report"),
              onPress: () =>
                usePanels.getState().openSheet("report", { conversationId, messageId: id }),
            } as const,
          ]),
    ]);

  return (
    <View style={styles.row}>
      {words ? (
        <>
          <ActionButton
            icon={copied ? "check" : "copy"}
            label={t(copied ? "actions.copied" : "actions.copy")}
            onPress={() => void copy()}
          />
          <ActionButton
            ref={thumbs}
            icon={liked === undefined ? "opinion" : liked ? "good" : "bad"}
            label={t(
              liked === undefined
                ? "actions.feedback"
                : liked
                  ? "actions.wasGood"
                  : "actions.wasBad",
            )}
            on={liked !== undefined}
            onPress={opine}
          />
          <ActionButton
            icon={reading ? "stop" : "speaker"}
            label={t(reading ? "actions.quiet" : "actions.read")}
            on={reading}
            onPress={read}
          />
        </>
      ) : null}
      <ActionButton
        icon="again"
        label={t("actions.retry")}
        onPress={() => void retry(conversationId, first.id).then(say)}
      />
      {words && !secret ? (
        <ActionButton ref={more} icon="dots" label={t("actions.more")} onPress={open} />
      ) : null}
      {versions ? <VersionSwitch versions={versions} conversationId={conversationId} /> : null}
      <SourcesLine message={message} beside short={versions !== undefined} />
    </View>
  );
}

const styles = StyleSheet.create({
  // The first icon stands under the first letter.
  row: { flexDirection: "row", flexWrap: "wrap", alignItems: "center", marginLeft: -9 },
});
