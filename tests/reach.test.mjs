import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";
import ts from "typescript";

const load = async (name) => {
  const source = await readFile(new URL(`../src/components/three/props/${name}.ts`, import.meta.url), "utf8");
  const { outputText } = ts.transpileModule(source, { compilerOptions: { module: "ESNext", target: "ES2022" } });
  return import(`data:text/javascript,${encodeURIComponent(outputText)}`);
};
const { LOWEST, REACH, armTo, leanFor, sitFor } = await load("motion");
const { DROP, levelAt } = await load("swell");

const TALL = 3.3;
const stand = (forward, up) => {
  const sit = sitFor(forward, up, TALL);
  return { sit, lean: leanFor(forward, up, TALL, sit) };
};

const reaches = (forward, up) => {
  const { sit, lean } = stand(forward, up);
  return armTo(forward / TALL, up / TALL, lean, sit) <= REACH + 0.003;
};

test("everything from the lowest place he can work at up to his brow is within reach", () => {
  for (let up = LOWEST; up <= 0.94; up += 0.01) {
    // close to the ground he has to be right in front of it; higher up his arm goes further out
    const furthest = up < 0.24 ? 0.2 : 0.32;
    for (let forward = 0.05; forward <= furthest; forward += 0.01) assert.ok(reaches(forward * TALL, up * TALL), `${forward.toFixed(2)}, ${up.toFixed(2)} of his height`);
  }
});

test("the ground itself is out of reach, so nothing may be picked up from it", () => {
  assert.ok(!reaches(0.13 * TALL, 0.03 * TALL));
});

test("the bench in the stone scene lifts bricks and lids to where his hands can go", async () => {
  const layout = await readFile(new URL("../src/components/three/props/index.ts", import.meta.url), "utf8");
  const scene = await readFile(new URL("../src/components/three/places/stone-acts.ts", import.meta.url), "utf8");
  const [, wide, high] = layout.match(/bench: \[0, 0, (\d+), (\d+)\]/).map(Number);
  const width = Number(scene.match(/const BENCH = \{[^}]*wide: ([\d.]+)/)[1]);
  assert.ok((width * high) / wide + 0.06 >= LOWEST * 3.3);
});

test("he kneels only for what is low, and more the lower it is", () => {
  assert.equal(sitFor(0.7, 2.4, TALL), 0);
  const depths = [2, 1.6, 1.2, 0.8].map((up) => sitFor(0.7, up, TALL));
  depths.reduce((last, now) => { assert.ok(now >= last); return now; });
  assert.ok(depths.at(-1) > 0.5);
});

test("he does not jump between two postures", () => {
  let last = stand(0.8, 3);
  for (let up = 2.99; up > 0.4; up -= 0.01) {
    const next = stand(0.8, up);
    assert.ok(Math.abs(next.sit - last.sit) < 0.05);
    assert.ok(Math.abs(next.lean - last.lean) < 0.12);
    last = next;
  }
});

test("water stands higher before the gate than after it, and never below its bed", () => {
  const levels = { high: 0.6, low: 0.2, gate: 1 };
  for (let time = 0; time < 20; time += 0.7) {
    assert.ok(levelAt(1 + DROP[1] + 0.5, time, levels) > levelAt(1 + DROP[0] - 0.5, time, levels));
    assert.ok(levelAt(0, time, { ...levels, low: 0 }) >= 0);
  }
});
