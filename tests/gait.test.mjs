import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";
import ts from "typescript";

const source = await readFile(new URL("../src/lib/gait.ts", import.meta.url), "utf8");
const { outputText } = ts.transpileModule(source, { compilerOptions: { module: "ESNext", target: "ES2022" } });
const { STEP, bendTwo, footAt, hipHeight, phase, presence, stride } = await import(`data:text/javascript,${encodeURIComponent(outputText)}`);

const LIMBS = { thigh: 0.51, shin: 0.42 };
const near = (a, b, slack = 1e-3) => assert.ok(Math.abs(a - b) < slack, `${a} is not ${b}`);
const end = (a, b, first, second) => [Math.sin(a) * first + Math.sin(a + b) * second, Math.cos(a) * first + Math.cos(a + b) * second];

test("a planted foot stays on one spot of ground", () => {
  for (const side of [0, 1]) {
    const start = side === 0 ? 0 : STEP;
    const spot = start + footAt(start, side).forward;
    for (let d = start; d < start + STEP * 0.99; d += 0.01) {
      const { thigh, shin } = stride(d, side, LIMBS, 1);
      const [forward, down] = end(thigh, shin, LIMBS.thigh, LIMBS.shin);
      near(d + forward, spot);
      near(down, hipHeight(d, LIMBS, 1));
    }
  }
});

test("he always stops in the same stance, one panel later", () => {
  assert.deepEqual(footAt(6, 0), footAt(0, 0));
  near(footAt(48, 1).forward, footAt(0, 1).forward);
});

test("feet never jump, walking either way", () => {
  for (const side of [0, 1]) for (let d = -4; d < 4; d += 0.001) near(footAt(d, side).forward, footAt(d + 0.001, side).forward, 0.01);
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
