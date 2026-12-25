/** Avatar: the same call as in voice, with a living character instead of the pet. */
import { useIsFocused } from "expo-router";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { StyleSheet, View } from "react-native";
import Animated, { FadeIn } from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import Svg, { Defs, LinearGradient, RadialGradient, Rect, Stop } from "react-native-svg";

import { usePreferences } from "@/shared/preferences";
import { useTheme } from "@/shared/theme/useTheme";
import { CallWords, useCall } from "@/shared/ui/call";
import { CAPTION, dockTop, HINT_HEIGHT, MODES_HEIGHT, standOn } from "@/shared/ui/dock";
import { TitleButton, TopBar } from "@/shared/ui/modes";
import { usePanels } from "@/shared/ui/panels";
import { useScreenSize } from "@/shared/ui/useScreenSize";

import { characterOf, PLAIN, type Character } from "../characters";
import { AvatarStage } from "./AvatarStage";
import { CharacterSheet } from "./CharacterSheet";

/** The controls on top, the name, its line and a few words. */
const ABOVE = 224;
/** Without the words, while the person dresses it. */
const ABOVE_CHOOSING = 118;
/** Its tummy, where the pet flies in: how high, and how wide, as shares of its height. */
const TUMMY = { up: 0.3, size: 0.2 };

export function AvatarScreen() {
  const { t } = useTranslation();
  const { mode } = useTheme();
  const insets = useSafeAreaInsets();
  const { width, height } = useScreenSize();
  const focused = useIsFocused();
  const covered = usePanels((panels) => panels.menu || panels.sheet !== null);
  const [choosing, setChoosing] = useState(false);
  const [sheet, setSheet] = useState(0);
  const character = characterOf(usePreferences((chosen) => chosen.avatar));
  const look = usePreferences((chosen) => chosen.avatarLooks[character.id]) ?? PLAIN;

  const top = insets.top + ABOVE;
  // Its feet stand above the controls and the hint, also when it leans closer to talk.
  const insetBottom = standOn(insets.bottom, MODES_HEIGHT);
  const controls = height - dockTop({ height, insetBottom }) + CAPTION;
  const bottom = controls + HINT_HEIGHT + 12;
  const tall = Math.min(width * 0.85, height - top - bottom);
  const call = useCall({
    name: character.name,
    spot: { x: width / 2, y: height - bottom - tall * TUMMY.up, size: tall * TUMMY.size },
  });

  return (
    <View style={styles.screen}>
      <Ground key={character.id} colors={character.ground[mode]} dark={mode === "dark"} />
      <AvatarStage
        {...{ character, look }}
        // It steps back above the sheet, to be seen while it changes.
        top={choosing ? insets.top + ABOVE_CHOOSING : top}
        bottom={choosing ? sheet + 14 : bottom}
        state={call.state}
        dark={mode === "dark"}
        // A panel over it gets the whole phone. The sheet it is chosen in is not one of those.
        running={focused && !covered}
        choosing={choosing}
        onTap={call.interrupt}
      />
      <View pointerEvents="box-none" style={{ paddingTop: insets.top }}>
        <TopBar />
        <TitleButton
          name={character.name}
          line={call.line}
          secret={call.secret}
          label={t("avatar.current", { name: character.name })}
          hint={t("avatar.change")}
          onPress={() => setChoosing(true)}
        />
        {/* While it is being chosen it stands where its words are. */}
        {choosing ? null : <CallWords call={call} />}
      </View>
      <CharacterSheet open={choosing} onClose={() => setChoosing(false)} onHeight={setSheet} />
    </View>
  );
}

type GroundProps = { colors: Character["ground"]["light" | "dark"]; dark: boolean };

/** A calm ground, with the light behind the character. */
function Ground({ colors: [high, low], dark }: GroundProps) {
  const { width, height } = useScreenSize();
  return (
    <Animated.View entering={FadeIn.duration(500)} style={StyleSheet.absoluteFill}>
      <Svg width={width} height={height}>
        <Defs>
          <LinearGradient id="ground" x1="0" y1="0" x2="0" y2="1">
            <Stop offset="0" stopColor={high} />
            <Stop offset="0.85" stopColor={low} />
          </LinearGradient>
          <RadialGradient
            id="light"
            {...{ cx: width / 2, cy: height * 0.62, r: height * 0.33 }}
            gradientUnits="userSpaceOnUse"
          >
            <Stop offset="0" stopColor="#ffffff" stopOpacity={dark ? 0.12 : 0.65} />
            <Stop offset="1" stopColor="#ffffff" stopOpacity={0} />
          </RadialGradient>
        </Defs>
        <Rect width={width} height={height} fill="url(#ground)" />
        <Rect width={width} height={height} fill="url(#light)" />
      </Svg>
    </Animated.View>
  );
}

const styles = StyleSheet.create({ screen: { flex: 1, overflow: "hidden" } });
