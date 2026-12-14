import assert from "node:assert/strict";
import test from "node:test";
import { createRotationAngles } from "../scripts/icon-animation.mjs";

test("generates one full rotation with the configured step", () => {
  assert.deepEqual(
    createRotationAngles(1, 90),
    [90, 180, 270, 0]
  );
});

test("generates multiple rotations and finishes on the original orientation", () => {
  const angles = createRotationAngles(2, 120);

  assert.deepEqual(angles, [120, 240, 0, 120, 240, 0]);
});

test("uses a final partial step when the step does not divide a rotation", () => {
  const angles = createRotationAngles(2, 100);

  assert.deepEqual(angles, [
    100, 200, 300, 40,
    140, 240, 340, 0
  ]);
});

test("rejects invalid rotation parameters", () => {
  assert.throws(() => createRotationAngles(0, 90), RangeError);
  assert.throws(() => createRotationAngles(1, 0), RangeError);
  assert.throws(() => createRotationAngles(1, 361), RangeError);
});
