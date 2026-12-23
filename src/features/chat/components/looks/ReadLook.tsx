/** A document or a text file, to read here. The whole of it can be handed to another app. */
import { useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import { Pressable, ScrollView, StyleSheet } from "react-native";

import {
  CanvasDocumentVersionSchema,
  canvasDocumentTitle,
  CONVERSATIONS_BASE_PATH,
  requestJson,
} from "@/core";
import { bringText, handOver, keep } from "@/shared/files";
import { ApiError, OfflineError, useSession } from "@/shared/session";
import { fonts } from "@/shared/theme/tokens";
import { LoadState } from "@/shared/ui/LoadState";
import { Sheet } from "@/shared/ui/panels";
import { toast } from "@/shared/ui/toast";
import { Txt } from "@/shared/ui/Txt";

import { usePlace, type ReadAbout } from "../../look";
import { AnswerText } from "../AnswerBlocks";
import { Parts } from "./Part";

/** What a screen can hold of a text at once. */
const MOST = 120_000;
const MARKDOWN = /\.(md|markdown)$/i;

async function bring({ path, file, messageId }: ReadAbout, conversationId: string) {
  if (path) {
    try {
      const names = [useSession.getState().user?.id ?? "", conversationId].map(encodeURIComponent);
      const asked = new URLSearchParams({ messageId, path });
      const latest = await requestJson(
        `${CONVERSATIONS_BASE_PATH}/${names.join("/")}/documents/latest?${asked}`,
        { schema: CanvasDocumentVersionSchema },
      );
      return latest.content;
    } catch (error) {
      // It is not kept as a document: then as the file it was.
      if (!file || !(error instanceof ApiError)) throw error;
    }
  }
  if (!file) throw new ApiError(404);
  return bringText(file);
}

type ReadLookProps = {
  about: ReadAbout;
  frame: { open: boolean; tall: boolean; onClose: () => void; onBack?: () => void };
};

export function ReadLook({ about, frame }: ReadLookProps) {
  const { t } = useTranslation();
  const { conversationId, look } = usePlace();
  const { path, file, messageId, researchId } = about;
  const [text, setText] = useState<string | null>(null);
  const [state, setState] = useState<"loading" | "offline" | "failed">("loading");
  const [tries, setTries] = useState(0);

  useEffect(() => {
    let here = true;
    bring({ kind: "read", title: "", path, file, messageId }, conversationId).then(
      (content) => here && setText(content),
      (error: unknown) => here && setState(error instanceof OfflineError ? "offline" : "failed"),
    );
    return () => {
      here = false;
    };
    // Its file is made anew with every drawing: the names say whether it is another one.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [path, file?.blobId, messageId, conversationId, tries]);

  const name = file?.name ?? `${canvasDocumentTitle(path ?? "")}.md`;
  const share = async () => {
    if (text === null) return;
    const uri = keep(name, text);
    if (!(await handOver({ name, uri, mime: file?.mime ?? "text/markdown" })))
      toast(t("file.failed"));
  };
  const whole = text === null || text.length <= MOST;
  const shown = whole ? text : text.slice(0, MOST);
  return (
    <Sheet
      {...frame}
      title={about.title}
      action={
        text === null
          ? undefined
          : { icon: "share", label: t("file.share"), onPress: () => void share() }
      }
    >
      <Parts>
        {researchId ? (
          <Pressable
            accessibilityRole="button"
            hitSlop={10}
            onPress={() => look({ kind: "research", messageId, id: researchId })}
            style={({ pressed }) => ({ opacity: pressed ? 0.5 : 1 })}
          >
            <Txt variant="small" color="muted" style={styles.link}>
              {t("research.how")}
            </Txt>
          </Pressable>
        ) : null}
        {shown === null ? (
          <LoadState
            state={state}
            onRetry={() => {
              setState("loading");
              setTries((now) => now + 1);
            }}
          />
        ) : MARKDOWN.test(name) ? (
          <AnswerText text={shown} />
        ) : (
          <ScrollView horizontal showsHorizontalScrollIndicator={false}>
            <Txt variant="small" selectable style={styles.code}>
              {shown}
            </Txt>
          </ScrollView>
        )}
        {whole ? null : (
          <Txt variant="small" color="muted">
            {t("file.beginning")}
          </Txt>
        )}
      </Parts>
    </Sheet>
  );
}

const styles = StyleSheet.create({
  link: { textDecorationLine: "underline" },
  code: { fontFamily: fonts.mono },
});
