import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { test } from "node:test";
import ts from "typescript";

const compile = async (file) => ts.transpileModule(await readFile(new URL(`../src/lib/${file}.ts`, import.meta.url), "utf8"), { compilerOptions: { module: "ESNext", target: "ES2022" } }).outputText;
const url = (code) => `data:text/javascript,${encodeURIComponent(code)}`;
const gait = url(await compile("gait"));
const { plan, placeAt, timeAt, lengthOf } = await import(url((await compile("tour")).replace(/["']\.\/gait["']/, JSON.stringify(gait))));

const scenes = [
  { top: 0, travel: 800, words: [10, 40, 12] },
  { top: 1700, travel: 700, words: [18] },
  { top: 3300, travel: 0, words: [] },
];
const legs = plan(scenes);

test("the tour is one unbroken path from the first scene to the last", () => {
  assert.equal(legs[0].from, 0);
  assert.equal(legs.at(-1).to, 3300);
  legs.slice(1).forEach((leg, i) => assert.equal(leg.from, legs[i].to));
});
test("it never runs backward", () => {
  for (let t = 0; t < lengthOf(legs); t += 0.25) assert.ok(placeAt(legs, t + 0.25) >= placeAt(legs, t));
});
test("longer passages get more time", () => assert.ok(legs[2].seconds > legs[0].seconds));
test("a scene that acts out its one passage takes the time it asks for", () => {
  const asks = scenes.map((scene, i) => (i === 1 ? { ...scene, seconds: 30 } : scene));
  const played = plan(asks);
  const long = played.findIndex(({ from }) => from === 1700);
  assert.ok(played[long].seconds >= 30 && played[long].seconds < 33);
  // and nothing else changes
  played.forEach((leg, i) => i !== long && assert.deepEqual(leg, legs[i]));
});
test("it can pick up from wherever the visitor stopped", () => {
  for (const y of [0, 130, 799, 1200, 2500]) assert.ok(Math.abs(placeAt(legs, timeAt(legs, y)) - y) < 1e-6);
});
test("before the start and after the end it stays put", () => {
  assert.equal(placeAt(legs, -5), 0);
  assert.equal(placeAt(legs, 1e6), 3300);
});
