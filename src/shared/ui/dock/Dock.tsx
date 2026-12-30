/**
 * The dock: the magnet at the bottom of every screen, and the app's one pet.
 *
 * It is drawn once, above the navigation, so the pet is never remounted: moving
 * between screens carries it from place to place, and in voice the magnet opens
 * and lets it out. What it shows comes from the screen in front (`useDock`).
 */
import { useEffect, useRef } from "react";
import { useTranslation } from "react-i18next";
import { Pressable, StyleSheet, View } from "react-native";
import { useReanimatedKeyboardAnimation } from "react-native-keyboard-controller";
import Animated, {
  Easing,
  FadeIn,
  FadeOut,
  ReduceMotion,
  useAnimatedProps,
  useAnimatedStyle,
  useDerivedValue,
  useSharedValue,
  withTiming,
} from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import Svg, { Defs, LinearGradient, Path, Rect, Stop } from "react-native-svg";

import { useTheme } from "@/shared/theme/useTheme";
import { usePanels } from "@/shared/ui/panels";
import { Pet } from "@/shared/ui/pet";
import { Txt } from "@/shared/ui/Txt";
import { degrees } from "../degrees";
import { useScreenSize } from "../useScreenSize";

import { DockActionButton } from "./DockActionButton";
import { DockCallButton } from "./DockCallButton";
import { DockModes } from "./DockModes";
import { DockNod } from "./DockNod";
import { DockTextField } from "./DockTextField";
import { DockFiles, useFilesHeight } from "./DockFiles";
import { useDockStore, type DockConfig } from "./dockStore";
import {
  actionRects,
  BODY_SHARE,
  CAPTION,
  DOCK_CLEARANCE,
  fallFrames,
  frameFor,
  halfPath,
  haloPath,
  haloShare,
  insetUnderKeyboard,
  isCall,
  lowered,
  mixFrames,
  playBody,
  MODES_HEIGHT,
  standOn,
  TEXT_MOST,
  growthFor,
  type DockShape,
  type DockFrame,
  type PetSpot,
} from "./geometry";
import { sizeAt } from "./play";
import { ABOVE_GAP, useDockAbove, useDockGrowth } from "./useDockGrowth";
import { useIntro } from "./useIntro";
import { useNod } from "./useNod";
import { usePlay } from "./usePlay";
import { useBar } from "./writing";

const AnimatedPath = Animated.createAnimatedComponent(Path);

/** The pet is drawn at one size and scaled, so its liquid never restarts. */
const PET_SIZE = 360;
/** In the dock itself it is smaller than this, everywhere else far larger. */
const SMALL_PET = 100;
const EASE = Easing.bezier(0.22, 1, 0.36, 1);
/** On the way in: it lets go softly, like something that falls, and lands without a stop. */
const SWEEP = Easing.bezier(0.45, 0.05, 0.15, 1);
const FADE_HEIGHT = 56;
/** The page makes room for what comes over the bar as softly as that comes, and takes it back sooner. */
const ROOM_IN = 220;
const ROOM_OUT = 180;
/** Room for the one line above the dock, so the page has faded out before it. */
export const HINT_HEIGHT = 72;
/** How far the pet jumps for a yes, and shakes its head for a no. */
const JUMP = 22;
const SHAKE = 7;

/** The shapes with a text field. */
const holdsText = (shape: DockShape) => shape === "field" || shape === "composer";

/** Opening the magnet takes its time; under the person's fingers it is quicker, and quickest for one more line. */
function timeFor(before: DockShape, shape: DockShape, from: DockFrame, to: DockFrame): number {
  if (before === shape) return 200;
  if (before === "write" || shape === "write") return 420;
  if (before === "mark") return 1150;
  // Out of sight, the two ways in come back as the one text field.
  if (before === "away" && shape === "field") return 900;
  return from.open !== to.open || from.halo !== to.halo ? 750 : 500;
}

/** The dock's frame, easing to each new shape from wherever it is. */
function useFrame(
  shape: DockShape,
  spot: PetSpot | undefined,
  text: number,
  floor: number,
  above: number,
) {
  const { width, height } = useScreenSize();
  const insets = useSafeAreaInsets();
  const screen = { width, height, insetTop: insets.top, insetBottom: floor };
  const target = frameFor(shape, screen, spot, text, above);
  const key = JSON.stringify([shape, screen, spot, text, above]);
  const from = useSharedValue(target);
  const to = useSharedValue(target);
  const progress = useSharedValue(1);
  const before = useRef(shape);
  /** The logo is on its way down. */
  const falls = useSharedValue(false);
  const frame = useDerivedValue(() =>
    (falls.get() ? fallFrames : mixFrames)(from.get(), to.get(), progress.get()),
  );
  /** Until when it is on its way in. */
  const arriving = useRef(0);
  useEffect(() => {
    // The field measures itself as it comes in: that may not start the way in again, and shorter.
    if (before.current === shape && Date.now() < arriving.current) return to.set(target);
    const duration = timeFor(before.current, shape, to.get(), target);
    const arrives = duration > 750;
    arriving.current = arrives ? Date.now() + duration : 0;
    from.set((falls.get() ? fallFrames : mixFrames)(from.get(), to.get(), progress.get()));
    falls.set(before.current === "mark" && shape !== "mark");
    before.current = shape;
    to.set(target);
    progress.set(0);
    progress.set(
      withTiming(1, {
        duration,
        easing: arrives ? SWEEP : EASE,
        reduceMotion: ReduceMotion.System,
      }),
    );
    // `target` follows from the key; the shared values never change identity.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key]);
  return { frame, target, width, height };
}

/**
 * How much of the screen the keyboard takes from the dock. A keyboard that writes in
 * the side panel is not the dock's own, so there it stays where it is.
 */
function useKeyboardRoom(insetBottom: number) {
  const keyboard = useReanimatedKeyboardAnimation();
  const aside = usePanels((panels) => panels.menu);
  const own = useSharedValue(1);
  const covered = insetUnderKeyboard(insetBottom);
  useEffect(() => {
    own.set(withTiming(aside ? 0 : 1, { duration: 300 }));
  }, [aside, own]);
  // With a keyboard of its own the phone says one is open that takes no room: then nothing moves.
  return useDerivedValue(
    () => own.get() * Math.max(0, -keyboard.height.get() - covered * keyboard.progress.get()),
  );
}

const NOBODY_YET: DockConfig["pet"] = { state: "idle", label: "" };

export function Dock() {
  const config = useDockStore((store) => store.config);
  const alone = useIntro(config !== null);
  // At the start only the logo is there, also before the first screen has said what it shows.
  const shown: DockConfig | null = alone
    ? {
        shape: "mark",
        pet: config?.pet ?? NOBODY_YET,
        // Its place is the splash screen's, whatever will stand under the dock.
        under: MODES_HEIGHT,
      }
    : config;
  return shown ? <DockView config={shown} /> : null;
}

function DockView({ config }: { config: DockConfig }) {
  const { t } = useTranslation();
  const { colors } = useTheme();
  const { composer } = config;
  const bar = useBar();
  const writes = holdsText(config.shape);
  const writing = writes && composer !== undefined && bar.open;
  const shape = writing ? "write" : config.shape;
  const insets = useSafeAreaInsets();
  const stand = standOn(insets.bottom, config.mode ? MODES_HEIGHT : config.under);
  // On home the keyboard needs the room of what stands there.
  const over = shape === "write" && config.shape === "field" ? undefined : config.above;
  const { frame, target, width, height } = useFrame(
    ...([shape, config.pet.spot, bar.text, stand] as const),
    over && over.height > 0 ? over.height + ABOVE_GAP : 0,
  );
  const playing = config.shape === "play";
  const { pose, mood, poke } = usePlay(playing);
  const { now: said, jump, shake } = useNod();
  // The keyboard covers the choice of modes: the dock comes down onto the keys.
  const taken = useKeyboardRoom(stand);

  const left = useAnimatedProps(() => ({
    d: halfPath(lowered(frame.value, pose.value.dipLeft * frame.value.play), "left"),
  }));
  const right = useAnimatedProps(() => ({
    d: halfPath(lowered(frame.value, pose.value.dipRight * frame.value.play), "right"),
  }));
  const halo = useAnimatedProps(() => ({ d: haloPath(frame.value) }));
  const sunk = useAnimatedStyle(() => ({ transform: [{ translateY: frame.value.drop }] }));
  const lifted = useAnimatedStyle(() => ({
    transform: [{ translateY: -taken.value }],
  }));
  const files = useFilesHeight();
  const growth = useDockGrowth();
  const beside = useDockAbove();
  const lift = composer ? beside : 0;
  const room = useSharedValue(lift);
  useEffect(() => {
    room.set(
      withTiming(lift, {
        duration: lift > room.get() ? ROOM_IN : ROOM_OUT,
        easing: Easing.out(Easing.quad),
        reduceMotion: ReduceMotion.System,
      }),
    );
  }, [lift, room]);
  // The page's fade belongs to the dock: it leaves as the magnet opens and lets the pet out.
  const faded = useAnimatedStyle(() => ({
    opacity: Math.max(0, frame.value.page * 2 - 1),
    transform: [{ translateY: -room.value }],
  }));
  /** 1 the pet has turned into the button that sends, or that ends a dictation. */
  const button = writing && (bar.dictating || bar.ready);
  /** Not there for a screen reader either. */
  const unseen = button || shape === "down";
  const turned = useSharedValue(0);
  useEffect(() => {
    turned.set(withTiming(button ? 1 : 0, { duration: 260, easing: EASE }));
  }, [button, turned]);
  const reach = width / 4;
  const body = playBody(width);
  const pet = useAnimatedStyle(() => {
    const { petX, petY, petSize, play, climb, yields, hidden } = frame.value;
    const { x, y, rise, turn, stretch } = pose.value;
    // Flattened or stretched, it keeps its feet where they are.
    const lift = (y + stretch / 2) * body;
    // The keyboard takes half of its room from below: it goes up by half, and shrinks to fit.
    const smaller = 1 - yields * Math.min(0.65, Math.max(0, taken.value) / (2 * petSize));
    return {
      opacity: Math.min(1, (1 - hidden) * 5) * (1 - turned.value),
      transform: [
        { translateX: petX - PET_SIZE / 2 + x * reach * play + SHAKE * shake.get() },
        {
          translateY:
            petY -
            PET_SIZE / 2 -
            (lift + rise * climb) * play +
            (taken.value / 2) * yields -
            JUMP * jump.get(),
        },
        {
          scale:
            smaller *
            (petSize / PET_SIZE) *
            (1 + (sizeAt(rise) - 1) * play) *
            (1 - 0.35 * turned.value) *
            (1 + 0.12 * jump.get()),
        },
        { scaleX: 1 - stretch * 0.7 * play },
        { scaleY: 1 + stretch * play },
        { rotate: degrees(turn * play + 90 * turned.value) },
      ],
    };
  });
  // The pet's drawing is a little smaller than the logo's ball: the ball shrinks into it, not around it.
  const ball = useAnimatedStyle(() => ({
    opacity: frame.value.ball,
    transform: [{ scale: 0.86 + 0.14 * frame.value.ball }],
  }));
  // The game may stop in the middle of a jump: what it pressed comes back up with its end.
  const leftDip = useAnimatedStyle(() => ({
    transform: [{ translateY: pose.value.dipLeft * frame.value.play }],
  }));
  const rightDip = useAnimatedStyle(() => ({
    transform: [{ translateY: pose.value.dipRight * frame.value.play }],
  }));

  const onPet = playing
    ? poke
    : button
      ? undefined
      : writing
        ? composer?.onTalk
        : config.pet.onPress;
  const rects = actionRects(target);
  const call = isCall(config.shape);
  const away = config.shape === "away";
  const free = target.open === 1 && target.hidden === 0 && !writing && haloShare(target) === 0;
  // Where the page starts to fade, a line higher when a hint sits above the dock.
  const above = composer ? growth : 0;
  // The strip of the screen the magnet is drawn in, with room for the tallest text.
  const reachUp = DOCK_CLEARANCE - 2 + (writes ? growthFor(TEXT_MOST) : 0);
  const strip = reachUp + CAPTION + 12;
  const clear = target.bottom - DOCK_CLEARANCE - above;
  const floor = clear - (config.hint ? HINT_HEIGHT : 0);
  /** Before what stands over the bar has lifted it (`room`). */
  const ground = floor + lift;

  return (
    <Animated.View pointerEvents="box-none" style={[StyleSheet.absoluteFill, lifted]}>
      <Animated.View pointerEvents="none" style={[StyleSheet.absoluteFill, faded]}>
        {/* The page fades out before it reaches the dock. */}
        <Svg width={width} height={FADE_HEIGHT} style={[styles.band, { top: ground }]}>
          <Defs>
            <LinearGradient id="floor" x1="0" y1="0" x2="0" y2="1">
              <Stop offset="0" stopColor={colors.background} stopOpacity={0} />
              <Stop offset="1" stopColor={colors.background} stopOpacity={1} />
            </LinearGradient>
          </Defs>
          <Rect width={width} height={FADE_HEIGHT} fill="url(#floor)" />
        </Svg>
        {/* As tall as the screen, so the ground still reaches down when the keyboard lifts the dock. */}
        <View
          style={[
            styles.band,
            { top: ground + FADE_HEIGHT - 0.5, width, height, backgroundColor: colors.background },
          ]}
        />
      </Animated.View>

      {/* While it plays, the pet passes behind the pills. */}
      <Animated.View
        pointerEvents="box-none"
        style={[StyleSheet.absoluteFill, playing && styles.above, sunk]}
      >
        {/* Only the strip the magnet lives in: Android redraws all of it on every frame it moves. */}
        <Svg
          width={width}
          height={strip}
          viewBox={`0 ${target.bottom - reachUp} ${width} ${strip}`}
          pointerEvents="none"
          style={[styles.band, { top: target.bottom - reachUp }]}
        >
          {/* A hair of stroke closes the seam where the two halves meet. */}
          <AnimatedPath
            animatedProps={left}
            fill={colors.ink}
            stroke={colors.ink}
            strokeWidth={0.6}
          />
          <AnimatedPath
            animatedProps={right}
            fill={colors.ink}
            stroke={colors.ink}
            strokeWidth={0.6}
          />
          <AnimatedPath animatedProps={halo} fill={colors.ink} />
        </Svg>
      </Animated.View>

      {/* A pet that does nothing lets the touch through, such as the swipe that goes back. */}
      <Animated.View pointerEvents={onPet ? "box-none" : "none"} style={[styles.pet, pet]}>
        <Pressable
          accessibilityRole={onPet ? "button" : "image"}
          accessibilityLabel={writing ? t("voice.talk") : config.pet.label}
          accessibilityElementsHidden={unseen}
          importantForAccessibility={unseen ? "no-hide-descendants" : "auto"}
          disabled={!onPet}
          onPress={onPet}
        >
          <Pet
            size={PET_SIZE}
            state={playing ? mood : said?.yes ? "happy" : config.pet.state}
            glow={free}
            carried={playing || config.shape === "mark"}
            // Somebody else is seen instead of it, or the button it turned into.
            hidden={target.hidden === 1 || button}
            small={target.petSize < SMALL_PET}
          />
          <Animated.View
            pointerEvents="none"
            style={[styles.ball, { backgroundColor: colors.ink }, ball]}
          />
        </Pressable>
      </Animated.View>

      {config.actions ? (
        // Keyed by what they say: new actions are new buttons, fading in where the dock comes to rest.
        // A call's two stay the same ones, whatever their state and whoever's face is above them.
        <Animated.View
          key={call ? "call" : config.actions.left.label}
          pointerEvents={away ? "none" : "box-none"}
          accessibilityElementsHidden={away}
          importantForAccessibility={away ? "no-hide-descendants" : "auto"}
          style={[StyleSheet.absoluteFill, playing && styles.above, sunk]}
        >
          <Animated.View pointerEvents="box-none" style={[StyleSheet.absoluteFill, leftDip]}>
            {call ? (
              <DockCallButton action={config.actions.left} rect={rects.left} />
            ) : (
              <DockActionButton action={config.actions.left} rect={rects.left} side={-1} />
            )}
          </Animated.View>
          <Animated.View pointerEvents="box-none" style={[StyleSheet.absoluteFill, rightDip]}>
            {call ? (
              <DockCallButton action={config.actions.right} rect={rects.right} />
            ) : (
              <DockActionButton action={config.actions.right} rect={rects.right} side={1} />
            )}
          </Animated.View>
        </Animated.View>
      ) : null}
      {composer ? (
        <>
          {over ? (
            // Cut off where the bar begins: what comes and goes here does it from behind the bar.
            <View
              pointerEvents="box-none"
              style={[
                styles.over,
                {
                  left: target.left,
                  width: target.right - target.left,
                  top: rects.left.top - files - ABOVE_GAP - over.height,
                  height: over.height + ABOVE_GAP,
                },
              ]}
            >
              {over.content}
            </View>
          ) : null}
          <DockFiles bottom={rects.left.top} left={rects.left.left} width={rects.left.width} />
          <Animated.View pointerEvents="box-none" style={[StyleSheet.absoluteFill, sunk]}>
            <DockTextField
              key={config.shape}
              composer={composer}
              frame={frame}
              target={target}
              turned={turned}
              button={button}
            />
          </Animated.View>
        </>
      ) : null}

      {config.mode ? <DockModes mode={config.mode} taken={taken} /> : null}

      {said ? <DockNod key={said.count} yes={said.yes} word={said.word} top={clear - 24} /> : null}
      {config.hint && !said ? (
        <Animated.View
          entering={FadeIn.delay(300)}
          exiting={FadeOut.duration(80)}
          pointerEvents="box-none"
          style={[styles.hint, { top: floor + HINT_HEIGHT - 14 }]}
        >
          <Txt variant="small">{config.hint}</Txt>
        </Animated.View>
      ) : null}
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  pet: { position: "absolute", left: 0, top: 0, width: PET_SIZE, height: PET_SIZE },
  ball: {
    position: "absolute",
    left: (PET_SIZE * (1 - BODY_SHARE)) / 2,
    top: (PET_SIZE * (1 - BODY_SHARE)) / 2,
    width: PET_SIZE * BODY_SHARE,
    height: PET_SIZE * BODY_SHARE,
    borderRadius: PET_SIZE,
  },
  above: { zIndex: 1 },
  band: { position: "absolute", left: 0 },
  over: {
    position: "absolute",
    justifyContent: "flex-end",
    paddingBottom: ABOVE_GAP,
    overflow: "hidden",
  },
  hint: { position: "absolute", left: 0, right: 0, alignItems: "center" },
});
