import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";
import ts from "typescript";

const source = await readFile(new URL("../src/components/three/props/motion.ts", import.meta.url), "utf8");
const { outputText } = ts.transpileModule(source, { compilerOptions: { module: "ESNext", target: "ES2022" } });
const { STILL, afloat, coast, flight, handle, hang, lean, lifted, stageOf, stroke, sway } = await import(`data:text/javascript,${encodeURIComponent(outputText)}`);

const steps = (many) => Array.from({ length: many + 1 }, (_, i) => i / many);
const near = (a, b, slack = 1e-3) => assert.ok(Math.abs(a - b) < slack, `${a} is not ${b}`);

test("a balance leans to the heavier side and lies level when both are equal", () => {
  assert.ok(lean(3, 0, 0.3) > lean(3, 1, 0.3));
  assert.ok(lean(3, 1, 0.3) > lean(3, 2, 0.3));
  assert.ok(lean(1, 3, 0.3) < 0);
  near(lean(3, 0, 0.3), 0.3);
  assert.equal(lean(3, 3, 0.3), 0);
  assert.equal(lean(0, 0, 0.3), 0);
});

test("a spring passes its goal, then settles on it, however slow the computer is", () => {
  for (const delta of [1 / 120, 1 / 20]) {
    let now = STILL;
    let most = 0;
    for (let t = 0; t < 6; t += delta) {
      now = sway(now, 1, 40, 3, delta);
      most = Math.max(most, now.at);
    }
    assert.ok(most > 1.05 && most < 2);
    near(now.at, 1, 0.01);
  }
});

test("a hanging pan lags behind its hook and comes to rest below it", () => {
  let now = hang(STILL, 0.1, 1, 1.5, 1 / 60);
  assert.ok(now.at < 0);
  let crossed = false;
  for (let i = 0; i < 600; i++) {
    now = hang(now, 0, 1, 1.5, 1 / 60);
    crossed ||= now.at > 0;
  }
  assert.ok(crossed);
  near(now.at, 0, 0.01);
  assert.equal(hang(now, 5, 1, 1.5, 0), now);
});

test("a wheel keeps turning after it is let go", () => {
  let speed = 0;
  for (let i = 0; i < 120; i++) speed = coast(speed, 2, 1 / 60);
  assert.ok(speed > 1.9);
  for (let i = 0; i < 60; i++) speed = coast(speed, 0, 1 / 60);
  assert.ok(speed > 0.8 && speed < 1.2);
});

test("a hand never jumps, and has hold of a thing only between pile and place", () => {
  let before = handle(0, 6);
  for (const p of steps(6000).slice(1)) {
    const now = handle(p, 6);
    if (now.index === before.index) assert.ok(Math.abs(now.out - before.out) < 0.02);
    if (now.held) assert.ok(now.grip > 0.5 || now.out < 0.01, `grip ${now.grip} at ${p}`);
    before = now;
  }
  near(handle(1, 6).out, 0, 0.01);
});

test("each thing waits, is held once, and stays where it was put", () => {
  const order = ["waiting", "held", "placed"];
  for (const thing of [0, 2, 4]) {
    let stage = 0;
    for (const p of steps(4000)) {
      const now = order.indexOf(stageOf(p, 5, thing));
      assert.ok(now === stage || now === stage + 1);
      stage = now;
    }
    assert.equal(stage, 2);
  }
});

test("a carried thing starts and ends in its places and goes over, not through", () => {
  const [from, to] = [[0, 1, 0], [2, 0.5, 1]];
  assert.deepEqual(lifted(from, to, 0, 0.2), from);
  lifted(from, to, 1, 0.2).forEach((value, i) => near(value, to[i]));
  assert.ok(lifted(from, to, 0.5, 0.2)[1] >= 1.2);
});

test("a throw is a parabola", () => {
  assert.equal(flight(1, 3, 0, 0.5), 1);
  assert.equal(flight(1, 3, 1, 0.5), 3);
  const second = steps(10).slice(1, -1).map((t) => flight(1, 3, t + 0.1, 0.5) - 2 * flight(1, 3, t, 0.5) + flight(1, 3, t - 0.1, 0.5));
  second.forEach((fall) => near(fall, second[0], 1e-9));
  assert.ok(second[0] < 0);
});

test("a boat rides on the water and leans with its slope", () => {
  const flat = afloat(() => 0.2, 3, 0.5);
  near(flat.rise, 0.2);
  near(flat.tilt, 0);
  assert.ok(afloat((x) => x * 0.1, 0, 0.5).tilt > 0);
});

test("the paddle pulls only while it is in the water, and the stroke has no jump", () => {
  let before = stroke(0);
  for (const t of steps(2000).slice(1)) {
    const now = stroke(t * 2);
    if (now.down === 0) near(now.pull, 0, 0.01);
    for (const key of ["ahead", "down", "pull"]) assert.ok(Math.abs(now[key] - before[key]) < 0.05);
    before = now;
  }
  assert.equal(stroke(0.29).down, 1);
});
