/** The pet draws in every state, keeps out of the way of screen readers, and its shader compiles. */
import { render, screen } from "@testing-library/react-native";
import CanvasKitInit from "canvaskit-wasm";

import type { CompanionState } from "@/core";
import { degrees } from "@/shared/ui/degrees";
import { Pet } from "@/shared/ui/pet";
import { LIQUID_SHADER } from "@/shared/ui/pet/liquidShader";
import { AT_REST, easePose, hasArrived, POSES } from "@/shared/ui/pet/petMotion";

// Skia is native code: the tests draw the still body, as the web preview does.
jest.mock("@/shared/ui/pet/LiquidBody", () => jest.requireActual("@/shared/ui/pet/LiquidBody.web"));

const STATES = Object.keys(POSES) as CompanionState[];

it.each(STATES)("draws the %s pet, hidden from screen readers", async (state) => {
  await render(<Pet state={state} size={360} glow />);
  expect(screen.queryByTestId("pet")).toBeNull();
  expect(screen.getByTestId("pet", { includeHiddenElements: true })).toBeTruthy();
});

it("eases from one state to the next without a jump and arrives", () => {
  let now = { pose: POSES.idle, velocity: AT_REST };
  for (let frame = 0; frame < 300; frame++) {
    const next = easePose(now.pose, now.velocity, POSES.sad, 1 / 60);
    expect(Math.abs(next.pose.tilt - now.pose.tilt)).toBeLessThan(0.6);
    now = next;
  }
  expect(now.pose.tilt).toBeCloseTo(POSES.sad.tilt, 2);
  expect(now.pose.flow).toBeCloseTo(POSES.sad.flow, 2);
});

it("comes to rest in every state, and only when nothing of it moves", () => {
  for (const state of STATES) {
    let now = { pose: POSES.happy, velocity: AT_REST };
    let frames = 0;
    if (state !== "happy") expect(hasArrived(now.pose, now.velocity, POSES[state])).toBe(false);
    while (!hasArrived(now.pose, now.velocity, POSES[state]) && frames < 600) {
      now = easePose(now.pose, now.velocity, POSES[state], 1 / 60);
      frames += 1;
    }
    // A few seconds: the liquid drifts long after the face has settled.
    expect(frames).toBeLessThan(60 * 5);
  }
  expect(hasArrived(POSES.idle, { ...AT_REST, tilt: 1 }, POSES.idle)).toBe(false);
});

it("turns the pet by angles the native side can read, however long it rests", () => {
  let now = { pose: POSES.listening, velocity: AT_REST };
  let smallest = 1;
  for (let frame = 0; frame < 60 * 90; frame++) {
    now = easePose(now.pose, now.velocity, POSES.idle, 1 / 60);
    if (now.pose.tilt !== 0) smallest = Math.min(smallest, Math.abs(now.pose.tilt));
    expect(degrees(now.pose.tilt)).toMatch(/^-?\d+\.\d{3}deg$/);
  }
  // Smaller than any normal double: written out as it is, this closed the app on Android.
  expect(smallest).toBeLessThan(2.3e-308);
});

it("has a liquid shader that compiles", async () => {
  const canvasKit = await CanvasKitInit();
  const errors: string[] = [];
  const effect = canvasKit.RuntimeEffect.Make(LIQUID_SHADER, (error) => errors.push(error));
  expect(errors).toEqual([]);
  expect(effect).not.toBeNull();
});
