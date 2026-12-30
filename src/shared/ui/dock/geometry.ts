/**
 * The shape of the dock: the logo's magnet laid along the bottom of the screen,
 * with the pet as its ball.
 *
 * One set of numbers describes every form it takes, so going from one screen to
 * the next is a change of numbers and the shape flows between them. Everything
 * here is a worklet: it runs on the UI thread, once per frame while it moves.
 */

/** `bar` two actions, `composer` a text field with the pet in a round of its own at the end, `open` two separate pills with the pet free, `away` only the pet, `play` the pet small on the two pills,
 * `field` one text field from edge to edge with the pet free above it, `call` two round controls with the pet free,
 * `inside` the same two with the pet gone into something the screen draws. While something is written, `field` and `composer`
 * both become `write`: the text above, the controls below it, the pet as the last of them.
 * `down` all of it under the edge of the screen, where a page is there only to be read.
 * `mark` the logo itself in the middle of the screen, exactly where the splash screen has it, its ball not yet the pet. */
export type DockShape =
  | "bar"
  | "composer"
  | "open"
  | "away"
  | "play"
  | "field"
  | "write"
  | "call"
  | "inside"
  | "down"
  | "mark";

/** Where the pet goes in, and how large it is there. */
export type PetSpot = { x: number; y: number; size: number };

export type DockFrame = {
  left: number;
  right: number;
  bottom: number;
  top: number;
  /** The arch: centre, outer and inner radius. */
  cx: number;
  cy: number;
  outer: number;
  inner: number;
  /** 0 one magnet, 1 two pills. */
  open: number;
  /** Half the space between the two sides, once open. */
  gap: number;
  /** 0 pills, 1 circles. */
  disc: number;
  /** The round at the end of the left side that holds the pet: its radius. As small as the side's own end, it is not there. */
  halo: number;
  /** The middle of the text field's second control, the one beside the pet. */
  side: number;
  /** 1 the page fades out before it reaches the dock. */
  page: number;
  /** How far the controls have sunk below their place. */
  drop: number;
  petX: number;
  petY: number;
  petSize: number;
  /** 0 the pet stays in its place, 1 it moves as its game says (play.ts). */
  play: number;
  /** From the pills up to the middle of the free screen, where the playing pet is at home. */
  climb: number;
  /** 1 the pet gives way to the keyboard, by moving up half as much and getting smaller. */
  yields: number;
  /** 1 the pet has gone into what the screen draws. */
  hidden: number;
  /** The roundest a leg's end gets. The logo's own are almost square. */
  foot: number;
  /** 1 the pet is still the logo's flat ball. */
  ball: number;
};

export type Screen = { width: number; height: number; insetTop: number; insetBottom: number };

export const DOCK_HEIGHT = 62;
/** From the bottom safe area to the top of the arch: what a scrolling screen must leave free. */
export const DOCK_CLEARANCE = 100;

const MARGIN = 12;
const OUTER = 50;
const INNER = 32;
const CORNER = 26;
/** The inner corner of each leg, beside the pet. */
const HEEL = 8;
const FILLET = 12;
/** Half the space between the two pills. */
const HALF_GAP = 5;
/** The same between the two round controls, and the line of words under them. */
export const DISC_GAP = 21;
export const CAPTION = 26;
/** How far a curve's handles reach to its corner: for the pills, and for a true circle. */
const SOFT = 2 / 3;
const CIRCLE = 0.5523;
const PET_IN_DOCK = 82;
/** The round that holds the pet in the composer: a little taller than the bar, above and below alike. */
const HALO = 38;
const NO_HALO = DOCK_HEIGHT / 2;
const PET_IN_HALO = 72;
/** The round controls inside the bar, and how large the pet is as one of them. */
export const BUTTON = 40;
const PET_AS_BUTTON = 54;
/** While something is written: above the text, and from the text to the end of the bar. */
export const TEXT_TOP = 14;
const UNDER_TEXT = 57;
/** The typeface's own line. */
export const TEXT_LINE = 20;
/** The tallest the text gets before it scrolls. */
export const TEXT_MOST = 7 * TEXT_LINE;
/** What the top of home takes: its controls, and the words of a private conversation. */
const UNDER_TITLE = 112;

/** Under the dock, on the screens that have it: the choice between text, voice and avatar. */
export const MODES_HEIGHT = 40;
/** The same place on the sign-in screen: one line of small print. */
export const PRINT_HEIGHT = 24;
const UNDER_GAP = 10;

/** Where what stands under the dock ends, from the bottom of the screen. */
export const underFloor = (insetBottom: number): number => Math.max(insetBottom, MARGIN);

/** What the dock stands on: the bottom safe area, with what is under the dock over it, `under` tall. */
export const standOn = (insetBottom: number, under = 0): number =>
  under > 0 ? underFloor(insetBottom) + under + UNDER_GAP : insetBottom;

/** The pet's body takes this much of its box. */
export const BODY_SHARE = 0.7;

/** The body's width down on the pills: small enough to have room to play. */
export function playBody(width: number): number {
  return Math.min(150, width * 0.385);
}

/** The top edge of the controls at rest, for a screen that stands something on them. */
export function dockTop({ height, insetBottom }: Pick<Screen, "height" | "insetBottom">): number {
  return height - Math.max(insetBottom, MARGIN) - 2 - DOCK_HEIGHT;
}

/**
 * How much of the bottom safe area the dock gives back above an open keyboard, which
 * already covers it. The dock's own margin stays, so it never touches the keys.
 */
export function insetUnderKeyboard(insetBottom: number): number {
  return Math.max(insetBottom - MARGIN, 0);
}

/** The shapes whose two controls are round. */
export const isCall = (shape: DockShape): boolean => shape === "call" || shape === "inside";

/** How much taller the bar is than at rest, for a text of this height. */
export const growthFor = (text: number): number => TEXT_TOP + text + UNDER_TEXT - DOCK_HEIGHT;

/** One unit of the logo's drawing (BrandMark, 80 wide) on the splash screen: its picture is 120 wide there (app.config.ts). */
const SPLASH_UNIT = (120 / 512) * 6.423;

/** The logo in the middle of the screen. The magnet is drawn in its own strip and lifted from there. */
function logoFrame(bar: DockFrame, height: number): DockFrame {
  const unit = SPLASH_UNIT;
  const cy = bar.bottom - 19 * unit;
  return {
    ...bar,
    left: bar.cx - 26 * unit,
    right: bar.cx + 26 * unit,
    top: cy,
    cy,
    outer: 26 * unit,
    inner: 11 * unit,
    foot: 3 * unit,
    page: 0,
    drop: height / 2 + 20 * unit - bar.bottom,
    petY: height / 2 + 16.9 * unit,
    petSize: (16.2 * unit) / BODY_SHARE,
    ball: 1,
  };
}

/** Where everything sits for a shape on this screen. `text`: how tall the text being written is. `above`: what stands over the resting text field. */
export function frameFor(
  shape: DockShape,
  screen: Screen,
  spot?: PetSpot,
  text = TEXT_LINE,
  above = 0,
): DockFrame {
  const { width, height, insetTop, insetBottom } = screen;
  const top = dockTop(screen);
  const bottom = top + DOCK_HEIGHT;
  const cy = bottom - 36;
  const bar: DockFrame = {
    left: MARGIN,
    right: width - MARGIN,
    bottom,
    top,
    cx: width / 2,
    cy,
    outer: OUTER,
    inner: INNER,
    open: 0,
    gap: HALF_GAP,
    disc: 0,
    halo: NO_HALO,
    side: width - MARGIN - NO_HALO,
    page: 1,
    drop: 0,
    petX: width / 2,
    petY: bottom - 30,
    petSize: PET_IN_DOCK,
    play: 0,
    climb: 0,
    yields: 0,
    hidden: 0,
    foot: DOCK_HEIGHT / 2,
    ball: 0,
  };
  if (shape === "bar") return bar;
  if (shape === "down") {
    // The pet stays in its place in the magnet, so they go and come back as one.
    const drop = DOCK_HEIGHT * 2 + insetBottom;
    return { ...bar, page: 0, drop, petY: bar.petY + drop };
  }
  if (shape === "mark") return logoFrame(bar, height);
  if (shape === "composer") {
    // One side alone, as in `field`. Its end and the round share a centre, so the round grows out of it.
    return {
      ...bar,
      open: 1,
      cx: width - MARGIN - HALO + NO_HALO + HALF_GAP,
      halo: HALO,
      side: width - MARGIN - 2 * HALO - BUTTON / 2,
      petX: width - MARGIN - HALO,
      petY: top + DOCK_HEIGHT / 2,
      petSize: PET_IN_HALO,
    };
  }
  if (shape === "write") {
    const last = width - MARGIN - NO_HALO;
    return {
      ...bar,
      open: 1,
      cx: width - MARGIN + HALF_GAP,
      top: top - growthFor(text),
      side: last - BUTTON - 6,
      petX: last,
      petY: bottom - NO_HALO,
      petSize: PET_AS_BUTTON,
    };
  }
  const free = { ...bar, page: 0 };
  const call = isCall(shape);
  const words = insetTop + (height < 720 ? 172 : 196) + (shape === "open" || call ? 40 : 0);
  const room = top - (call ? CAPTION : 0) - words;
  if (shape === "field") {
    // The cut between the two sides has moved out past the right one, which leaves one pill.
    const under = insetTop + UNDER_TITLE;
    const height = top - above - under;
    return {
      ...free,
      open: 1,
      cx: width - MARGIN + HALF_GAP,
      petY: under + height * 0.5,
      petSize: Math.min(width * 0.72, height * 0.92, 300),
      yields: 1,
    };
  }
  const round: DockFrame = {
    ...free,
    open: 1,
    gap: DISC_GAP,
    disc: 1,
    left: width / 2 - DISC_GAP - DOCK_HEIGHT,
    right: width / 2 + DISC_GAP + DOCK_HEIGHT,
    bottom: bottom - CAPTION,
    top: top - CAPTION,
    cy: cy - CAPTION,
  };
  if (shape === "inside" && spot) {
    return { ...round, petX: spot.x, petY: spot.y, petSize: spot.size, hidden: 1 };
  }
  if (shape === "play") {
    const body = playBody(width);
    const petY = top - body / 2 + 4;
    return {
      ...free,
      open: 1,
      petY,
      petSize: body / BODY_SHARE,
      play: 1,
      climb: petY - (words + room * 0.5),
    };
  }
  // The pet is free: as large as the room between the words above and the pills below.
  return {
    ...(call ? round : free),
    open: 1,
    drop: shape === "away" ? DOCK_HEIGHT * 2 + insetBottom : 0,
    petY: words + room * 0.52,
    petSize: Math.min(width * 0.98, room * 1.2, 400),
  };
}

/** The frame `progress` of the way from one to another. */
export function mixFrames(from: DockFrame, to: DockFrame, progress: number): DockFrame {
  "worklet";
  const mix = (a: number, b: number) => a + (b - a) * progress;
  return {
    left: mix(from.left, to.left),
    right: mix(from.right, to.right),
    bottom: mix(from.bottom, to.bottom),
    top: mix(from.top, to.top),
    cx: mix(from.cx, to.cx),
    cy: mix(from.cy, to.cy),
    outer: mix(from.outer, to.outer),
    inner: mix(from.inner, to.inner),
    open: mix(from.open, to.open),
    gap: mix(from.gap, to.gap),
    disc: mix(from.disc, to.disc),
    halo: mix(from.halo, to.halo),
    side: mix(from.side, to.side),
    page: mix(from.page, to.page),
    drop: mix(from.drop, to.drop),
    petX: mix(from.petX, to.petX),
    petY: mix(from.petY, to.petY),
    petSize: mix(from.petSize, to.petSize),
    play: mix(from.play, to.play),
    climb: mix(from.climb, to.climb),
    yields: mix(from.yields, to.yields),
    hidden: mix(from.hidden, to.hidden),
    foot: mix(from.foot, to.foot),
    ball: mix(from.ball, to.ball),
  };
}

/** The closed magnet from edge to edge. */
function lying({ left, right, bottom }: DockFrame) {
  "worklet";
  return { left, right, cx: (left + right) / 2, cy: bottom - 36 };
}

/**
 * The way from the logo to the first screen, bent through a third frame, so it never
 * stops there: the magnet falls and lies down, still in one piece, while its ball grows
 * into the pet in the middle, and parts only as it lands.
 */
export function fallFrames(from: DockFrame, to: DockFrame, progress: number): DockFrame {
  "worklet";
  const { petX, petY, petSize, play, climb, yields, page } = to;
  const { left, right, cx, cy } = lying(to);
  const lies = { left, right, cx, cy, outer: OUTER, inner: INNER, open: 0, foot: DOCK_HEIGHT / 2 };
  const pet = { petX, petY, petSize, play, climb, yields, page, ball: 0, drop: 0 };
  const via = { ...to, ...lies, ...pet, top: to.bottom - DOCK_HEIGHT };
  // `climb` counts only once the pet plays: held from the start, the pet stays in the middle.
  return mixFrames(
    mixFrames({ ...from, climb }, via, progress),
    mixFrames(via, to, progress),
    progress,
  );
}

/** The same frame with its controls pressed down by `by` points. */
export function lowered(frame: DockFrame, by: number): DockFrame {
  "worklet";
  if (by === 0) return frame;
  const { top, cy, bottom } = frame;
  return { ...frame, top: top + by, cy: cy + by, bottom: bottom + by };
}

/** A path that draws nothing, for a side that is not there. */
const NOTHING = "M0 0Z";

/**
 * One half of the magnet as an SVG path, from its outer end to the middle.
 *
 * It opens in two steps: first the arch draws back into the bar, then the cut end
 * rounds off into a pill.
 */
export function halfPath(frame: DockFrame, side: "left" | "right"): string {
  "worklet";
  const { cx, cy, outer, top, bottom, open } = frame;
  const retract = Math.min(1, open * 2);
  const round = Math.max(0, open * 2 - 1);
  const inner = frame.inner + (frame.gap - frame.inner) * round;
  const most = CORNER + (DOCK_HEIGHT / 2 - CORNER) * frame.disc;
  const reach = SOFT + (CIRCLE - SOFT) * frame.disc;
  const sign = side === "left" ? -1 : 1;
  const end = side === "left" ? cx - frame.left : frame.right - cx;
  // Pushed off the edge, this side is not there.
  if (round > 0 && end - inner < 2) return NOTHING;

  // Distances are measured outwards from the middle, so both sides share the same steps.
  const at = (out: number, y: number) => `${(cx + sign * out).toFixed(2)} ${y.toFixed(2)}`;
  const mix = (a: number, b: number) => a + (b - a) * round;

  /** A rounded corner between two points, by its own tip. */
  type Spot = readonly [out: number, y: number];
  const bend = (from: Spot, corner: Spot, to: Spot) => {
    const handle = (start: Spot) =>
      at(start[0] + (corner[0] - start[0]) * reach, start[1] + (corner[1] - start[1]) * reach);
    return `C${handle(from)} ${handle(to)} ${at(to[0], to[1])}`;
  };

  // Corners shrink with the room beside the arch, so the outline stays smooth on the way.
  const beside = Math.max(0, end - outer);
  const cut = Math.max(0, Math.min(most, (end - inner) / 2));
  const corner = round > 0 ? cut : Math.min(CORNER, beside);
  const fillet = Math.min(FILLET, beside / 2) * (1 - retract);
  const foot = Math.min(cut, frame.foot);
  const heel = Math.min(foot, HEEL + (most - HEEL) * round);

  const joint = Math.asin(Math.min(Math.max(cy - top, 0), outer) / outer);
  const start = joint + fillet / outer;
  const tip = start + (Math.PI / 2 - start) * (1 - retract);
  const jointX = outer * Math.cos(joint);
  const sweepOut = side === "left" ? 1 : 0;

  const shoulder =
    round > 0
      ? `L${at(mix(jointX, inner + cut), mix(cy - outer * Math.sin(joint), top))}` +
        bend(
          [mix(jointX, inner + cut), mix(cy - outer * Math.sin(joint), top)],
          [mix(inner * Math.cos(joint), inner), mix(cy - inner * Math.sin(joint), top)],
          [inner, mix(cy, top + cut)],
        )
      : `L${at(jointX + fillet, top)}Q${at(jointX, top)} ${at(outer * Math.cos(start), cy - outer * Math.sin(start))}` +
        `A${outer} ${outer} 0 0 ${sweepOut} ${at(outer * Math.cos(tip), cy - outer * Math.sin(tip))}` +
        `L${at(inner * Math.cos(tip), cy - inner * Math.sin(tip))}` +
        `A${inner} ${inner} 0 0 ${1 - sweepOut} ${at(inner, cy)}`;

  return (
    `M${at(end, bottom - foot)}L${at(end, top + corner)}` +
    bend([end, top + corner], [end, top], [end - corner, top]) +
    shoulder +
    `L${at(inner, bottom - heel)}` +
    bend([inner, bottom - heel], [inner, bottom], [inner + heel, bottom]) +
    `L${at(end - foot, bottom)}` +
    bend([end - foot, bottom], [end, bottom], [end, bottom - foot]) +
    "Z"
  );
}

/** How much of the round that holds the pet is there, 0..1. */
export function haloShare({ halo }: DockFrame): number {
  "worklet";
  return (halo - NO_HALO) / (HALO - NO_HALO);
}

/** The middle of the round that holds the pet. */
function haloCentre({ cx, gap, bottom }: DockFrame) {
  "worklet";
  return { x: cx - gap - NO_HALO, y: bottom - NO_HALO };
}

/** The round that holds the pet, joined to the bar above and below by a soft curve. */
export function haloPath(frame: DockFrame): string {
  "worklet";
  const { halo, bottom } = frame;
  if (halo - NO_HALO < 0.1) return NOTHING;
  const top = bottom - DOCK_HEIGHT;
  const { x, y } = haloCentre(frame);
  // Each joint is part of a circle that touches both the bar's edge and the round.
  const away = Math.sqrt((halo + FILLET) ** 2 - (NO_HALO + FILLET) ** 2);
  const share = halo / (halo + FILLET);
  const touch = x - away * share;
  const rise = (NO_HALO + FILLET) * share;
  const at = (a: number, b: number) => `${a.toFixed(2)} ${b.toFixed(2)}`;
  const joint = `A${FILLET} ${FILLET} 0 0 0`;
  return (
    `M${at(x - away, top)}${joint} ${at(touch, y - rise)}` +
    `A${halo.toFixed(2)} ${halo.toFixed(2)} 0 1 1 ${at(touch, y + rise)}` +
    `${joint} ${at(x - away, bottom)}Z`
  );
}

/** The rectangle of each action, at rest. */
export function actionRects(frame: DockFrame) {
  const { left, right, top, cx, open, gap, outer, halo } = frame;
  const edge = open === 1 ? gap : outer - 2;
  const end = halo > NO_HALO ? haloCentre(frame).x - halo + 2 : cx - edge;
  return {
    left: { left, width: Math.max(0, end - left), top },
    right: { left: cx + edge, width: Math.max(0, right - cx - edge), top },
  };
}
