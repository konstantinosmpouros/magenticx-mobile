/** A file the agent made. A picture is shown as itself, anything else by its name. */
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { Image, Pressable, StyleSheet } from "react-native";

import {
  canvasDocumentPath,
  fileExtension,
  fileIcon,
  filePreviewKind,
  fileTypeOf,
  type ArtifactBlock,
} from "@/core";
import { bringFile, handOver, smallPictureOf, useSmallPicture } from "@/shared/files";
import { radius } from "@/shared/theme/tokens";
import { useTheme } from "@/shared/theme/useTheme";
import type { IconName } from "@/shared/ui/Icon";
import { toast } from "@/shared/ui/toast";
import { viewPicture } from "@/shared/ui/viewer";

import { usePlace } from "../look";
import { ResultCard } from "./ResultCard";

/** The widest and the tallest a picture is in an answer. */
const PICTURE = 280;
const PICTURE_WIDTH = 960;
const MARK_WIDTH = 160;

export function FileCard({ block, running }: { block: ArtifactBlock; running: boolean }) {
  const { t } = useTranslation();
  const { colors } = useTheme();
  const { conversationId, messageId, made, look } = usePlace();
  const [busy, setBusy] = useState(false);
  const [shape, setShape] = useState(4 / 3);

  // Two files may have the same name: the one it chose to show is meant.
  const named = made.filter(({ name }) => name === block.filename);
  const kept = named.find(({ presented }) => presented) ?? named[0];
  const title = block.title || block.filename;
  const mime = block.mime || kept?.mime || "";
  const type = fileTypeOf(mime, block.filename);
  const { thumbnail, snippet } = filePreviewKind(type, mime, block.filename);
  const asPicture = thumbnail === "image";
  const picture = useSmallPicture(
    thumbnail && kept?.blobId
      ? smallPictureOf(kept.id, asPicture ? PICTURE_WIDTH : MARK_WIDTH)
      : null,
  );

  const file = kept?.blobId
    ? { id: kept.id, blobId: kept.blobId, conversationId, messageId, name: kept.name, mime }
    : null;
  const open = async () => {
    if (!file || busy) return;
    if (snippet) {
      const path = canvasDocumentPath({ fileName: file.name, sourcePath: kept?.sourcePath });
      return look({ kind: "read", title, messageId, file, path: path ?? undefined });
    }
    setBusy(true);
    const uri = await bringFile(file).catch(() => null);
    setBusy(false);
    if (uri && asPicture)
      return viewPicture([{ id: file.id, uri, name: file.name, mime, image: true }], file.id);
    if (!uri || !(await handOver({ name: file.name, uri, mime }))) toast(t("file.failed"));
  };

  if (asPicture && picture)
    return (
      <Pressable
        accessibilityRole="imagebutton"
        accessibilityLabel={title}
        disabled={busy}
        onPress={() => void open()}
        style={({ pressed }) => ({ opacity: busy ? 0.5 : pressed ? 0.8 : 1 })}
      >
        <Image
          source={{ uri: picture }}
          onLoad={({ nativeEvent: { source } }) => {
            if (source?.width && source.height) setShape(source.width / source.height);
          }}
          style={[
            styles.picture,
            {
              backgroundColor: colors.soft,
              width: shape >= 1 ? PICTURE : PICTURE * shape,
              aspectRatio: shape,
            },
          ]}
        />
      </Pressable>
    );
  const kind = fileExtension(block.filename);
  return (
    <ResultCard
      icon={fileIcon(type, block.filename) as IconName}
      picture={picture}
      title={title}
      line={file ? kind : running ? t("file.preparing") : t("file.missing")}
      live={!file && running}
      busy={busy}
      onPress={file ? () => void open() : undefined}
    />
  );
}

const styles = StyleSheet.create({ picture: { borderRadius: radius.inner } });
