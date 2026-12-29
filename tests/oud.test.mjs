import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { test } from "node:test";
import ts from "typescript";

const source = await readFile(new URL("../src/lib/oud.ts", import.meta.url), "utf8");
const code = ts.transpileModule(source, { compilerOptions: { module: "ESNext", target: "ES2022" } }).outputText;
const { pitch, pluck } = await import(`data:text/javascript,${encodeURIComponent(code)}`);
const RATE = 44100;
let seed = 7;
const random = () => (seed = (seed * 16807) % 2147483647) / 2147483647;

/** The lag at which the sound repeats itself best. */
function heard(sound, guess) {
  const from = 8000;
  let best = [0, 0];
  for (let lag = Math.floor((RATE / guess) * 0.8); lag < (RATE / guess) * 1.2; lag++) {
    let sum = 0;
    for (let i = from; i < from + 6000; i++) sum += sound[i] * sound[i + lag];
    if (sum > best[1]) best = [lag, sum];
  }
  return RATE / best[0];
}

test("a string sounds at the note asked for", () => {
  for (const note of [110, 146.83, 293.66]) assert.ok(Math.abs(1200 * Math.log2(heard(pluck(note, 1, RATE, random), note) / note)) < 12);
});
test("it never clips, dies away, and ends in silence", () => {
  const sound = pluck(146.83, 2, RATE, random);
  const peak = (a, b) => Math.max(...sound.slice(a, b).map(Math.abs));
  assert.ok(peak(0, sound.length) <= 1);
  assert.ok(peak(RATE, RATE * 1.5) < peak(0, RATE / 2) * 0.7);
  assert.ok(Math.abs(sound.at(-1)) < 0.01);
});
test("an octave is seven steps up, in every scale", () => {
  for (const maqam of ["rast", "bayati", "hijaz"]) assert.ok(Math.abs(pitch(maqam, 9) / pitch(maqam, 2) - 2) < 1e-9);
});
test("notes below the root are lower", () => assert.ok(pitch("bayati", -1) < pitch("bayati", 0)));
