import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";
import ts from "typescript";

const source = await readFile(new URL("../src/lib/gait.ts", import.meta.url), "utf8");
const { outputText } = ts.transpileModule(source, { compilerOptions: { module: "ESNext", target: "ES2022" } });
const { BALL, STEP, armSwing, bendTwo, footAt, hipHeight, phase, presence, stride } = await import(`data:text/javascript,${encodeURIComponent(outputText)}`);

const LIMBS = { thigh: 0.51, shin: 0.42 };
const near = (a, b, slack = 1e-3) => assert.ok(Math.abs(a - b) < slack, `${a} is not ${b}`);
const end = (a, b, first, second) => [Math.sin(a) * first + Math.sin(a + b) * second, Math.cos(a) * first + Math.cos(a + b) * second];

test("a planted foot stays on one spot of ground, also while its heel comes up", () => {
  for (const side of [0, 1]) {
    const start = side === 0 ? 0 : STEP;
    const spot = start + footAt(start, side).forward + BALL;
    for (let d = start; d < start + STEP * 0.99; d += 0.01) {
      const { thigh, shin } = stride(d, side, LIMBS, 1);
      const [forward, down] = end(thigh, shin, LIMBS.thigh, LIMBS.shin);
      // the ankle turns about the ball of the foot, and the ball never moves
      const pitch = Math.max(footAt(d, side).pitch, 0);
      near(d + forward + Math.cos(pitch) * BALL, spot);
      near(hipHeight(d, LIMBS, 1) - down, Math.sin(pitch) * BALL);
    }
  }
});

test("he lands on the heel and leaves from the toes", () => {
  assert.ok(footAt(0, 0).pitch < -0.1);
  near(footAt(STEP * 0.4, 0).pitch, 0);
  assert.ok(footAt(STEP * 0.98, 0).pitch > 0.4);
});

test("each arm swings against the leg on its own side", () => {
  for (let d = 0; d < STEP * 2; d += 0.05) {
    const { forward } = footAt(d, 0);
    if (Math.abs(forward) > STEP * 0.15) assert.ok(armSwing(d) * forward < 0, `at ${d}`);
  }
});

test("he always stops in the same stance, one panel later", () => {
  assert.deepEqual(footAt(6, 0), footAt(0, 0));
  near(footAt(48, 1).forward, footAt(0, 1).forward);
});

test("feet never jump, walking either way", () => {
  for (const side of [0, 1]) for (let d = -4; d < 4; d += 0.001) near(footAt(d, side).forward, footAt(d + 0.001, side).forward, 0.01);
  for (const side of [0, 1]) for (let d = -4; d < 4; d += 0.001) for (const part of ["lift", "pitch", "toes"]) near(footAt(d, side)[part], footAt(d + 0.001, side)[part], 0.02);
});

test("a hand lands on its target", () => {
  const [a, b] = bendTwo(0.4, 0.3, 0.5, 0.45, -1);
  const [x, y] = end(a, b, 0.5, 0.45);
  near(x, 0.4);
  near(y, 0.3);
});

test("targets out of reach give a straight arm, not a broken one", () => {
  for (const [x, y] of [[9, 9], [0, 0], [-7, 0]]) assert.ok(bendTwo(x, y, 0.5, 0.45, -1).every(Number.isFinite));
});

test("a beat's action runs once while it is held and is hidden by the next beat", () => {
  assert.equal(phase(0, 0, 3), 0);
  assert.equal(phase(3, 3, 3), 1);
  assert.equal(phase(2.6, 3), 0);
  assert.equal(phase(3, 3), 0.5);
  assert.equal(phase(3.4, 3), 1);
  assert.equal(presence(3, 3), 1);
  assert.equal(presence(3.6, 3), 0);
});

test("a scene with a single passage plays it in full instead of dividing by zero", () => {
  assert.equal(phase(0, 0, 0), 1);
});
