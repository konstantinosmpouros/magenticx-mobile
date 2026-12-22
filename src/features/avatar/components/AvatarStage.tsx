/**
 * The living character, in a transparent page of its own (`stage/`). It has its own
 * thread, so its fur never slows the voice down. A phone without 3D sees a picture.
 */
import { useEffect, useRef, useState } from "react";
import { Image, StyleSheet, View } from "react-native";
import Animated, { useAnimatedStyle, useReducedMotion, withTiming } from "react-native-reanimated";
import { WebView } from "react-native-webview";

import type { CompanionState } from "@/core";
import type { AvatarLook } from "@/shared/preferences";
import { onVoiceLevel } from "@/shared/voice";

import { characterOf, type Character } from "../characters";
import { readModel, readPage } from "../stageFiles";

type StageProps = {
  character: Character;
  look: AvatarLook;
  state: CompanionState;
  dark: boolean;
  /** Free points above its head and below its feet. */
  top: number;
  bottom: number;
  /** Somebody is looking: otherwise nothing is drawn. */
  running: boolean;
  onTap: () => void;
};

type Said = { type: "ready" | "tap" | "failed" | "needs" | "shown"; id?: string };

export function AvatarStage(props: StageProps) {
  const { character, look, state, dark, top, bottom, running, onTap } = props;
  const calm = useReducedMotion();
  const page = useRef<WebView<object>>(null);
  const [html, setHtml] = useState<string | null>(null);
  const [ready, setReady] = useState(false);
  const [shown, setShown] = useState(false);
  const [failed, setFailed] = useState(false);
  const visible = useAnimatedStyle(() => ({ opacity: withTiming(shown ? 1 : 0) }));

  const call = (code: string) => page.current?.injectJavaScript(`window.stage?.${code};true;`);

  useEffect(() => {
    readPage().then(setHtml, () => setFailed(true));
  }, []);
  useEffect(() => {
    if (ready) call(`wish(${JSON.stringify({ frame: { top, bottom }, dark, calm })})`);
  }, [ready, top, bottom, dark, calm]);
  useEffect(() => {
    if (ready) call(`wish(${JSON.stringify({ character: character.id, look })})`);
  }, [ready, character, look]);
  useEffect(() => {
    if (ready) call(`wish(${JSON.stringify({ state })})`);
  }, [ready, state]);
  useEffect(() => {
    if (ready) call(`wish(${JSON.stringify({ running })})`);
  }, [ready, running]);
  useEffect(() => {
    if (ready) return onVoiceLevel((heard) => call(`wish({heard:${heard.toFixed(2)}})`));
  }, [ready]);

  const listen = (said: Said) => {
    if (said.type === "ready") setReady(true);
    else if (said.type === "tap") onTap();
    else if (said.type === "failed") setFailed(true);
    else if (said.type === "shown") setShown(true);
    else {
      const { id, model } = characterOf(said.id ?? "");
      readModel(model).then(
        (data) => call(`model("${id}","${data}")`),
        () => setFailed(true),
      );
    }
  };

  if (failed)
    return (
      <View pointerEvents="none" style={[StyleSheet.absoluteFill, styles.still, { bottom }]}>
        <Image source={character.picture} accessibilityLabel={character.name} style={styles.face} />
      </View>
    );
  if (!html) return null;
  return (
    <Animated.View
      accessible
      accessibilityRole="image"
      accessibilityLabel={character.name}
      style={[StyleSheet.absoluteFill, visible]}
    >
      <WebView<object>
        ref={page}
        source={{ html }}
        originWhitelist={["about:*"]}
        onShouldStartLoadWithRequest={({ url }) => url.startsWith("about:")}
        onMessage={({ nativeEvent }) => listen(JSON.parse(nativeEvent.data) as Said)}
        setSupportMultipleWindows={false}
        scrollEnabled={false}
        bounces={false}
        overScrollMode="never"
        style={styles.page}
      />
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  page: { flex: 1, backgroundColor: "transparent" },
  still: { alignItems: "center", justifyContent: "flex-end" },
  face: { width: 220, height: 220, borderRadius: 110 },
});
