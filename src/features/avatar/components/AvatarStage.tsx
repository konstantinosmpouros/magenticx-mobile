/**
 * The living character, in a transparent page of its own (`stage/`). It has its own
 * thread, so its fur never slows the voice down. Until its first frame is drawn, and
 * on a phone without 3D, its picture stands in the same place.
 */
import { useEffect, useRef, useState } from "react";
import { StyleSheet, View } from "react-native";
import Animated, { useAnimatedStyle, useReducedMotion, withTiming } from "react-native-reanimated";
import { WebView } from "react-native-webview";

import type { CompanionState } from "@/core";
import type { AvatarLook } from "@/shared/preferences";
import { useScreenSize } from "@/shared/ui/useScreenSize";
import { onVoiceLevel } from "@/shared/voice";

import type { Character } from "../characters";
import { pictureAt } from "../standing";
import { readPage } from "../stageFiles";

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
  /** The person is choosing another one. */
  choosing: boolean;
  onTap: () => void;
};

type Said = { type: "ready" | "tap" | "shown" | "failed" } | { type: "sharp"; sharp: number };

/** Pixels per point that this phone was found to manage: the next visit starts there, not with a second of stutter. */
let manages: number | null = null;

export function AvatarStage(props: StageProps) {
  const { character, look, state, dark, top, bottom, running, choosing, onTap } = props;
  const calm = useReducedMotion();
  const page = useRef<WebView<object>>(null);
  const [html, setHtml] = useState<string | null>(null);
  const [ready, setReady] = useState(false);
  const [shown, setShown] = useState(false);
  const [failed, setFailed] = useState(false);
  /** How many times the phone has ended the page, to have its memory. */
  const [ended, setEnded] = useState(0);
  const screen = useScreenSize();
  const visible = useAnimatedStyle(() => ({ opacity: withTiming(shown ? 1 : 0) }));
  const still = useAnimatedStyle(() => ({ opacity: withTiming(shown ? 0 : 1) }));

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
    if (ready && choosing) call("wish({choosing:true})");
  }, [ready, choosing]);
  useEffect(() => {
    if (!ready) return;
    let told = "";
    return onVoiceLevel((level) => {
      const heard = level.toFixed(2);
      if (heard !== told) call(`wish({heard:${heard}})`);
      told = heard;
    });
  }, [ready]);

  const fail = () => {
    setShown(false);
    setFailed(true);
  };
  const listen = (said: Said) => {
    if (said.type === "ready") {
      if (manages) call(`wish({sharp:${manages}})`);
      setReady(true);
    } else if (said.type === "sharp") manages = said.sharp;
    else if (said.type === "tap") onTap();
    else if (said.type === "shown") setShown(true);
    else fail();
  };
  /** The page is gone and its view stays empty: once it gets a new one, then the picture stays. */
  const revive = () => {
    if (ended > 0) return fail();
    setEnded(1);
    setReady(false);
    setShown(false);
  };

  return (
    <View
      accessible
      accessibilityRole="image"
      accessibilityLabel={character.name}
      style={StyleSheet.absoluteFill}
    >
      <Animated.Image
        testID="avatar-picture"
        source={character.picture}
        style={[styles.still, pictureAt(screen, { top, bottom }), still]}
      />
      {html && !failed ? (
        <Animated.View style={[StyleSheet.absoluteFill, visible]}>
          <WebView<object>
            key={ended}
            ref={page}
            source={{ html }}
            originWhitelist={["about:*"]}
            onShouldStartLoadWithRequest={({ url }) => url.startsWith("about:")}
            onMessage={({ nativeEvent }) => listen(JSON.parse(nativeEvent.data) as Said)}
            onRenderProcessGone={revive}
            onContentProcessDidTerminate={revive}
            setSupportMultipleWindows={false}
            scrollEnabled={false}
            bounces={false}
            overScrollMode="never"
            style={styles.page}
          />
        </Animated.View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  page: { flex: 1, backgroundColor: "transparent" },
  still: { position: "absolute" },
});
