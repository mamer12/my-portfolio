import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";
import ts from "typescript";

const source = await readFile(new URL("../src/components/three/verse-time.ts", import.meta.url), "utf8");
const { outputText } = ts.transpileModule(source, { compilerOptions: { module: "ESNext", target: "ES2022" } });
const { LETTER, PEN, REAR, SPEAR, SWORD, WORDS, WRITING, glint, horseAct, lit, opened, pathAt, rearAt, shine, shotAt, strokeAt, wordAt, written } = await import(`data:text/javascript,${encodeURIComponent(outputText)}`);

const STEPS = 4000;
const sweep = Array.from({ length: STEPS + 1 }, (_, i) => i / STEPS);
/** The largest change from one moment to the next. */
const jump = (of) => sweep.slice(1).reduce((most, p, i) => Math.max(most, Math.abs(of(p) - of(sweep[i]))), 0);

test("the eight words are reached one after another", () => {
  assert.equal(WORDS.length, 8);
  WORDS.slice(1).forEach((from, i) => assert.ok(from > WORDS[i]));
  assert.equal(wordAt(0), 0);
  WORDS.forEach((from, i) => assert.equal(wordAt(from), i + 1));
  assert.equal(wordAt(1), 8);
});

test("a word never goes dark again once it is gold", () => {
  WORDS.slice(0, -1).forEach((_, word) => {
    assert.equal(lit(0, word), 0);
    assert.equal(lit(1, word), 1);
    sweep.slice(1).forEach((p, i) => assert.ok(lit(p, word) >= lit(sweep[i], word)));
  });
});

test("only the word spoken of shines, and the last one shines to the end", () => {
  WORDS.forEach((from, word) => {
    if (word === WORDS.length - 1) return assert.ok(shine(1, word) > 0.99);
    assert.ok(shine((from + 0.02 + WORDS[word + 1] - 0.03) / 2, word) > 0.99);
    assert.ok(shine(WORDS[word + 1] + 0.011, word) < 1e-6);
  });
});

test("the last word is written after the pen is on the paper, and is whole before the scene ends", () => {
  assert.ok(PEN.paper <= WRITING[0]);
  assert.equal(written(WRITING[0]), 0);
  assert.equal(written(WRITING[1]), 1);
  assert.ok(WRITING[1] < 1);
  // the hand crosses the page as the word grows on the wall, and the nib is down while it does
  const middle = (WRITING[0] + WRITING[1]) / 2;
  assert.ok(Math.abs(strokeAt(middle).across - written(middle)) < 1e-9);
  assert.ok(strokeAt(WRITING[0]).lift < 0.01);
  assert.ok(strokeAt(1).lift > 0.99);
});

test("the horse stands before and after he rears, and comes down faster than he went up", () => {
  assert.equal(rearAt(0), 0);
  assert.ok(Math.abs(rearAt(REAR.top) - 1) < 1e-9);
  assert.ok(Math.abs(rearAt(REAR.down)) < 1e-9);
  assert.equal(rearAt(1), 0);
  assert.ok(REAR.down - REAR.fall < REAR.top - REAR.up);
  for (const part of ["rear", "crouch", "land", "paw", "square", "look"]) assert.ok(jump((p) => horseAct(p)[part]) < 0.06, part);
});

test("the forehooves change their place only while they are off the ground", () => {
  sweep.slice(1).forEach((p, i) => {
    if (horseAct(p).square !== horseAct(sweep[i]).square) assert.ok(rearAt(p) > 0.8);
  });
});

test("the hand has let go of one thing before it takes the next", () => {
  assert.ok(REAR.still < SWORD.reach && SWORD.leave < SPEAR.take && SPEAR.leave < LETTER.find && LETTER.open < PEN.take);
  assert.equal(opened(LETTER.pinch), 0);
  assert.equal(opened(LETTER.open), 1);
});

test("the light runs along the blade only while it is held up", () => {
  sweep.forEach((p) => {
    const run = glint(p);
    if (run < 0) return;
    assert.ok(run <= 1.0001 && p > SWORD.out && p < SWORD.back);
  });
});

test("a hand rests on its keys and moves without a jump between them", () => {
  const keys = [{ at: 0.2, to: [0, 0, 0] }, { at: 0.4, to: [1, 2, 0], round: [0, 0, 1] }, { at: 0.5, to: [1, 2, 0] }, { at: 0.7, to: [0, 1, 0] }];
  assert.deepEqual(pathAt(0, keys), [0, 0, 0]);
  assert.deepEqual(pathAt(0.45, keys).map((v) => Math.round(v * 1e9) / 1e9), [1, 2, 0]);
  assert.ok(Math.abs(pathAt(0.3, keys)[2] - 1) < 1e-9, "it swings out half way");
  assert.deepEqual(pathAt(1, keys), [0, 1, 0]);
  for (const axis of [0, 1, 2]) assert.ok(jump((p) => pathAt(p, keys)[axis]) < 0.01);
});

test("the camera moves without a cut", () => {
  const shots = [[0, 0, 9, 0, 0, 0, 0], [0.5, 0.4, 6, 1, 0.5, 0.5, 0.02], [1, 0.2, 8, 0, 0, 0, 0]];
  assert.deepEqual(shotAt(0, shots), shots[0]);
  assert.deepEqual(shotAt(1, shots), shots[2]);
  for (let part = 1; part < 7; part++) assert.ok(jump((p) => shotAt(p, shots)[part]) < 0.01);
});
