/**
 * One character, large, on a calm ground. It faces the person, looks around when
 * nobody asks, turns with a finger and answers a touch. Taken from the platform's
 * stage, without its spaces, things and camera.
 */
import * as THREE from "three";
import { RoomEnvironment } from "three/examples/jsm/environments/RoomEnvironment.js";

import { Avatar } from "./engine/avatar";
import type { EffectColors } from "./engine/effects";
import { SHAPES, type CharacterId } from "./engine/fluffs";
import { accent, accentPale, accentSoft } from "./engine/kit";
import { clamp, EMOTE_SECONDS, type AvatarState, type Emote } from "./engine/poses";
import { skinOf } from "./engine/shapes";
import { PLAIN, type Look } from "./engine/wardrobe";

const { damp, degToRad } = THREE.MathUtils;
/** Seconds alone before it falls asleep. */
const NAP_AFTER = 60;
/** A phone's share of the fur's layers. */
const LAYERS = 20;
/** Under about 40 frames a second it draws fewer pixels, down to this many per point. */
const SLOW_FRAME = 1 / 40;
const LEAST_SHARP = 0.8;
/** The character's height and width with its arms and signs, in its own units. */
const TALL = 1.72;
const WIDE = 2.4;
/** The camera looks down on it a little. */
const TILT = 0.09;

const LIGHT = {
  day: {
    ...{ key: "#fff3e4", keyPower: 2.5, fill: "#f3f6ff", ground: "#b9b4b4", fillPower: 0.55 },
    shine: 0.5,
  },
  night: {
    ...{ key: "#ffe9d2", keyPower: 1.75, fill: "#8d97b5", ground: "#1b1c24", fillPower: 0.4 },
    shine: 0.34,
  },
};

/** Where it stands: free pixels above its head and below its feet. */
export type Frame = { top: number; bottom: number };

export class Solo {
  /** Reduced motion: it moves only to say what it does. */
  calm = false;
  frame: Frame = { top: 0, bottom: 0 };
  /** The person's voice, 0..1. */
  heard = 0;

  private renderer: THREE.WebGLRenderer;
  private scene = new THREE.Scene();
  private camera = new THREE.PerspectiveCamera(30, 1, 0.1, 60);
  private key = new THREE.DirectionalLight();
  private fill = new THREE.HemisphereLight();
  private timer = new THREE.Timer();
  private cast = new Map<CharacterId, Avatar>();
  private avatar: Avatar | null = null;
  private looks: Partial<Record<CharacterId, Look>> = {};
  private paces: number[] = [];
  private colors: EffectColors = signs("#000000");

  private asked: AvatarState = "idle";
  /** Its own small act, only while nothing is asked of it. */
  private act: { state: AvatarState; until: number } | null = null;
  private glance: { x: number; y: number; until: number } | null = null;
  private now = 0;
  private next = 3;
  private alone = 0;
  private grow = 0;
  private pokes = 0;
  private turnedAt = 0;
  private press: { x: number; y: number; id: number; spin: number; moved: boolean } | null = null;
  private near = 1.2;
  private at: { px: number; bottom: number } | null = null;
  private size = { w: 0, h: 0 };
  private watch = new THREE.Vector3();
  private running = 0;

  constructor(
    private canvas: HTMLCanvasElement,
    private onTap: () => void,
  ) {
    const options = { canvas, antialias: true, alpha: true };
    this.renderer = new THREE.WebGLRenderer({ ...options, powerPreference: "high-performance" });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    this.renderer.toneMapping = THREE.NeutralToneMapping;
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFShadowMap;
    const reflections = new THREE.PMREMGenerator(this.renderer);
    this.scene.environment = reflections.fromScene(new RoomEnvironment(), 0.04).texture;
    reflections.dispose();

    const { key } = this;
    key.position.set(-3.6, 6.6, 4.6);
    key.castShadow = true;
    key.shadow.mapSize.set(1024, 1024);
    key.shadow.radius = 6;
    key.shadow.bias = -0.0004;
    key.shadow.normalBias = 0.03;
    Object.assign(key.shadow.camera, { left: -3, right: 3, top: 3, bottom: -3, near: 1, far: 18 });
    const rim = new THREE.DirectionalLight(0xe6dcff, 0.9);
    rim.position.set(3, 4, -5);
    this.scene.add(key, this.fill, rim, ground());

    Avatar.layers = LAYERS;
    this.night(false);
    this.listen();
  }

  // -- what the app asks for
  show(id: CharacterId) {
    const next = this.cast.get(id) ?? new Avatar(id, this.colors);
    if (this.avatar === next) return;
    if (!this.cast.has(id)) next.wear(this.looks[id] ?? PLAIN);
    if (!this.avatar) this.warm();
    else this.scene.remove(this.avatar.group, this.avatar.fx.group);
    this.cast.set(id, next);
    next.fx.group.scale.setScalar(0.8);
    next.spin = 0;
    this.scene.add(next.group, next.fx.group);
    this.avatar = next;
    this.grow = 0;
    if (this.asked === "idle") this.emote("wave");
  }
  /** The other shapes, one by one a little later: choosing one is then immediate. */
  private warm() {
    SHAPES.forEach((shape, i) => setTimeout(() => skinOf(shape), 1500 + 400 * i));
  }
  wear(id: CharacterId, look: Look) {
    this.looks[id] = look;
    this.cast.get(id)?.wear(look);
  }
  setState(state: AvatarState) {
    if (state === this.asked) return;
    this.asked = state;
    this.alone = 0;
    this.next = 3;
    if (state !== "idle") this.act = null;
  }
  night(dark: boolean) {
    const light = LIGHT[dark ? "night" : "day"];
    const ink = dark ? "#ffffff" : "#000000";
    this.key.color.set(light.key);
    this.key.intensity = light.keyPower;
    this.fill.color.set(light.fill);
    this.fill.groundColor.set(light.ground);
    this.fill.intensity = light.fillPower;
    this.scene.environmentIntensity = light.shine;
    // What they wear stays the same by day and by night; only its light changes.
    const base = new THREE.Color("#f6f4fa");
    const strong = new THREE.Color("#6d86c4");
    accent.color.copy(base).lerp(strong, 0.66);
    accentSoft.color.copy(base).lerp(strong, 0.27);
    accentPale.color.copy(base).lerp(strong, 0.07);
    this.colors = signs(ink);
    for (const { fx } of this.cast.values()) fx.recolor(this.colors);
  }
  /** Nothing is drawn while nobody looks. */
  run(on: boolean) {
    cancelAnimationFrame(this.running);
    if (!on) return;
    const loop = () => {
      this.running = requestAnimationFrame(loop);
      this.draw();
    };
    this.running = requestAnimationFrame(loop);
  }

  // -- what it does by itself
  private emote(state: Emote | AvatarState) {
    this.act = { state, until: this.now + (EMOTE_SECONDS[state as Emote] ?? 2.4) };
  }
  private behave(dt: number, avatar: Avatar) {
    if (this.asked !== "idle") return avatar.setState(this.asked);
    if (this.act && this.now > this.act.until) this.act = null;
    if (this.act) return avatar.setState(this.act.state);
    this.alone += dt;
    if (this.alone > NAP_AFTER) return avatar.setState("sleeping");
    avatar.setState("idle");
    this.next -= dt;
    if (this.calm || this.next > 0) return;
    this.next = 6 + Math.random() * 8;
    if (Math.random() < 0.2) return this.emote("thinking");
    const until = this.now + 1.4 + Math.random();
    this.glance = { x: (Math.random() - 0.5) * 5, y: 0.6 + Math.random() * 1.4, until };
  }
  private looksAt(): THREE.Vector3 | null {
    if (this.press?.moved) return null;
    const { glance } = this;
    if (glance && this.now < glance.until && this.asked === "idle")
      return this.watch.set(glance.x, glance.y, 4);
    return this.watch.copy(this.camera.position);
  }
  /** While it speaks its mouth follows made-up words: the sound itself is played by the phone. */
  private babble() {
    const t = this.now;
    const word = 0.42 + 0.4 * Math.sin(t * 20.4) * (0.6 + 0.4 * Math.sin(t * 4.7));
    const breath = Math.sin(t * 2.1) > -0.86 ? 1 : 0.05;
    return clamp((word + 0.22 * Math.sin(t * 11 + 1.9)) * breath);
  }

  // -- one frame
  private draw() {
    this.timer.update();
    this.keepPace(this.timer.getDelta());
    const dt = Math.min(this.timer.getDelta(), 1 / 20);
    this.now += dt;
    this.resize();
    const { avatar } = this;
    if (avatar) {
      this.behave(dt, avatar);
      const level =
        avatar.state === "speaking" ? this.babble() : avatar.state === "listening" ? this.heard : 0;
      const { camera, calm } = this;
      avatar.update(dt, { level, watch: this.looksAt(), camera, calm });
      this.grow = damp(this.grow, 1, 9, dt);
      avatar.group.scale.setScalar(Math.max(0.001, this.grow));
      if (!this.press?.moved && this.now - this.turnedAt > 1.1) {
        avatar.spin = Math.atan2(Math.sin(avatar.spin), Math.cos(avatar.spin));
        avatar.spin = damp(avatar.spin, 0, 3, dt);
      }
    }
    this.look(dt);
    if (avatar && this.at)
      avatar.detail(this.at.px * this.renderer.getPixelRatio() * avatar.group.scale.y);
    this.renderer.render(this.scene, this.camera);
  }
  /**
   * A phone that can't keep up draws fewer pixels, fewer still the further behind
   * it is. It goes by the middle frame of a second, so one hiccup changes nothing.
   */
  private keepPace(took: number) {
    if (!this.avatar || took <= 0) return;
    this.paces.push(Math.min(took, 0.5));
    if (this.paces.length < 5 || this.paces.reduce((a, b) => a + b, 0) < 1) return;
    const middle = this.paces.sort((a, b) => a - b)[this.paces.length >> 1]!;
    const sharp = this.renderer.getPixelRatio();
    this.paces = [];
    if (middle > SLOW_FRAME && sharp > LEAST_SHARP) {
      const less = sharp * clamp(Math.sqrt(1 / 50 / middle), 0.5, 0.85);
      this.renderer.setPixelRatio(Math.max(LEAST_SHARP, less));
    }
  }
  /** As large as the free middle of the screen lets it, with its feet on the same line. */
  private look(dt: number) {
    const { w, h } = this.size;
    const { top, bottom } = this.frame;
    const want = Math.max(40, Math.min(w / WIDE, (h - top - bottom) / TALL));
    const at = (this.at ??= { px: want, bottom });
    at.px = damp(at.px, want, 7, dt);
    at.bottom = damp(at.bottom, bottom, 7, dt);
    const talking = this.asked !== "idle" && this.asked !== "muted";
    this.near = damp(this.near, talking ? 0.95 : 1, 2.4, dt);
    const reach = (h / 2 / at.px / Math.tan(degToRad(this.camera.fov / 2))) * this.near;
    const up = (h / 2 - at.bottom) / at.px;
    this.camera.position.set(0, up + Math.sin(TILT) * reach, Math.cos(TILT) * reach);
    this.camera.lookAt(0, up, 0);
  }
  private resize() {
    const w = this.canvas.clientWidth || 1;
    const h = this.canvas.clientHeight || 1;
    if (w === this.size.w && h === this.size.h) return;
    this.size = { w, h };
    this.renderer.setSize(w, h, false);
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
  }

  // -- the person's finger
  private listen() {
    const { canvas } = this;
    canvas.addEventListener("pointerdown", (event) => {
      if (this.press) return;
      canvas.setPointerCapture(event.pointerId);
      const { clientX: x, clientY: y, pointerId: id } = event;
      this.press = { x, y, id, spin: this.avatar?.spin ?? 0, moved: false };
    });
    canvas.addEventListener("pointermove", (event) => {
      const { press } = this;
      if (!press || press.id !== event.pointerId) return;
      const across = event.clientX - press.x;
      if (!press.moved && Math.hypot(across, event.clientY - press.y) < 7) return;
      press.moved = true;
      this.alone = 0;
      this.turnedAt = this.now;
      if (this.avatar) this.avatar.spin = press.spin + across * 0.011;
    });
    const end = (event: PointerEvent) => {
      const { press } = this;
      if (!press || press.id !== event.pointerId) return;
      this.press = null;
      if (!press.moved && event.type === "pointerup" && this.touches(press)) this.tap();
    };
    canvas.addEventListener("pointerup", end);
    canvas.addEventListener("pointercancel", end);
  }
  /** On the character, not on the empty ground beside it. */
  private touches({ x, y }: { x: number; y: number }) {
    const { w, h } = this.size;
    const { px, bottom } = this.at ?? { px: 0, bottom: 0 };
    const feet = h - bottom;
    return Math.abs(x - w / 2) < px * 0.75 && y < feet + 12 && y > feet - px * TALL;
  }
  private tap() {
    const { avatar } = this;
    if (!avatar) return;
    avatar.poke();
    this.alone = 0;
    if (this.asked === "idle") {
      const state = (["yes", "happy", "wave"] as const)[this.pokes++ % 3];
      this.act = { state, until: this.now + 1.6 };
    }
    this.onTap();
  }
}

/** The signs around it, in the ink of the theme: colour belongs to the character. */
function signs(ink: string): EffectColors {
  const color = new THREE.Color(ink);
  return { main: color, gold: color, cool: color, cloud: color, alert: color };
}

/** Only its shadow, and a softer one where it touches. */
function ground(): THREE.Group {
  const size = 128;
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = size;
  const pen = canvas.getContext("2d")!;
  const soft = pen.createRadialGradient(64, 64, 0, 64, 64, 64);
  soft.addColorStop(0, "rgba(0,0,0,0.5)");
  soft.addColorStop(0.45, "rgba(0,0,0,0.2)");
  soft.addColorStop(1, "rgba(0,0,0,0)");
  pen.fillStyle = soft;
  pen.fillRect(0, 0, size, size);
  const floor = new THREE.Mesh(
    new THREE.CircleGeometry(9, 48),
    new THREE.ShadowMaterial({ opacity: 0.16 }),
  );
  floor.receiveShadow = true;
  const map = new THREE.CanvasTexture(canvas);
  const touch = new THREE.Mesh(
    new THREE.PlaneGeometry(2.1, 1.7),
    new THREE.MeshBasicMaterial({ map, transparent: true, depthWrite: false }),
  );
  touch.position.set(0, 0.004, 0.02);
  const root = new THREE.Group();
  for (const part of [floor, touch]) {
    part.rotation.x = -Math.PI / 2;
    root.add(part);
  }
  return root;
}
