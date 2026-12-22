/** Avatar: the pet goes into a character. A picture for now, the live one comes from the platform. */
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { StyleSheet, View } from "react-native";
import Animated, { FadeIn, FadeOut } from "react-native-reanimated";
import { useSafeAreaFrame, useSafeAreaInsets } from "react-native-safe-area-context";
import Svg, { Defs, LinearGradient, Rect, Stop } from "react-native-svg";

import { spacing } from "@/shared/theme/tokens";
import { useTheme } from "@/shared/theme/useTheme";
import { dockTop, useDock, type DockAction } from "@/shared/ui/dock";
import { ModeBar } from "@/shared/ui/modes";
import { Txt } from "@/shared/ui/Txt";

import { AVATARS, orbSpot, pictureBox } from "../avatars";
import { FLOOR, STAGE, stageAt, WALL } from "../stage";

/** How much of the picture's height fades into the stage, above and below. */
const FADE = 0.14;

export function AvatarScreen() {
  const { t } = useTranslation();
  const { mode, colors } = useTheme();
  const insets = useSafeAreaInsets();
  // Not the window's height: on Android it can leave out the system bars.
  const { width, height } = useSafeAreaFrame();
  const [chosen, setChosen] = useState(AVATARS[0]);
  const box = pictureBox(width, dockTop({ height, insetBottom: insets.bottom }));

  const action = (avatar: (typeof AVATARS)[number]): DockAction => ({
    label: avatar.name,
    icon: avatar.id === chosen.id ? "check" : undefined,
    selected: avatar.id === chosen.id,
    onPress: () => setChosen(avatar),
  });
  useDock({
    shape: "inside",
    actions: { left: action(AVATARS[0]), right: action(AVATARS[1]) },
    pet: { state: "idle", label: chosen.name, spot: orbSpot(chosen, box) },
  });

  return (
    <View style={styles.screen}>
      <View pointerEvents="none" style={StyleSheet.absoluteFill}>
        <Backdrop width={width} height={height} />
        <Animated.Image
          key={chosen.id}
          source={chosen.picture}
          accessibilityLabel={chosen.name}
          entering={FadeIn.duration(350)}
          exiting={FadeOut.duration(350)}
          style={[styles.picture, box]}
        />
        <Edge box={box} width={width} height={height} side="top" />
        <Edge box={box} width={width} height={height} side="bottom" />
        {/* In the dark theme the whole stage is dimmed as one, so the words stay readable. */}
        {mode === "dark" ? (
          <View
            style={[StyleSheet.absoluteFill, styles.dim, { backgroundColor: colors.background }]}
          />
        ) : null}
      </View>
      <View style={{ paddingTop: insets.top }}>
        <ModeBar mode="avatar" />
        <View style={styles.words}>
          <Txt variant="title" accessibilityRole="header">
            {chosen.name}
          </Txt>
          <Txt variant="small">{t("avatar.soon")}</Txt>
        </View>
      </View>
    </View>
  );
}

function Backdrop({ width, height }: { width: number; height: number }) {
  return (
    <Svg width={width} height={height} style={StyleSheet.absoluteFill}>
      <Defs>
        <LinearGradient id="stage" x1="0" y1="0" x2="0" y2="1">
          <Stop offset={STAGE.wall.at} stopColor={WALL} />
          <Stop offset={STAGE.floor.at} stopColor={FLOOR} />
        </LinearGradient>
      </Defs>
      <Rect width={width} height={height} fill="url(#stage)" />
    </Svg>
  );
}

type EdgeProps = {
  box: ReturnType<typeof pictureBox>;
  /** The screen's own size. */
  width: number;
  height: number;
  side: "top" | "bottom";
};

/** The picture's top or bottom edge melts into the stage behind it. */
function Edge({ box, width, height, side }: EdgeProps) {
  const tall = box.height * FADE;
  const top = side === "top" ? box.top : box.top + box.height - tall;
  // The colour the backdrop has right where the picture ends.
  const color = stageAt((side === "top" ? box.top : box.top + box.height) / height);
  const id = `edge-${side}`;
  return (
    <Svg width={width} height={tall} style={[styles.picture, { left: 0, top }]}>
      <Defs>
        <LinearGradient
          id={id}
          x1="0"
          y1={side === "top" ? 0 : 1}
          x2="0"
          y2={side === "top" ? 1 : 0}
        >
          <Stop offset="0" stopColor={color} stopOpacity={1} />
          <Stop offset="1" stopColor={color} stopOpacity={0} />
        </LinearGradient>
      </Defs>
      <Rect width={width} height={tall} fill={`url(#${id})`} />
    </Svg>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, overflow: "hidden" },
  picture: { position: "absolute" },
  dim: { opacity: 0.5 },
  words: { paddingHorizontal: spacing.lg, paddingTop: 21, gap: 8 },
});
