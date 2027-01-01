import assert from "node:assert/strict";
import { test } from "node:test";
import { load } from "./load.mjs";

const { follow, glide } = await load("lib/follow");
const run = (seconds, rate, target = 1, from = { at: 0, speed: 0 }) => {
  let state = from;
  const path = [];
  for (let i = 0; i < Math.round(seconds * rate); i++) {
    state = follow(state, target, 1 / rate);
    path.push(state.at);
  }
  return path;
};

test("it sets off gently, never turns back and never goes past the goal", () => {
  const path = run(2, 60);
  assert.ok(path[0] < 0.03);
  path.forEach((at, i) => assert.ok(at <= 1 && at >= (path[i - 1] ?? 0)));
});
test("it is there within a second", () => assert.ok(run(1, 60).at(-1) > 0.99));
test("slow and fast screens show the same movement", () => assert.ok(Math.abs(run(0.4, 30).at(-1) - run(0.4, 120).at(-1)) < 1e-6));
test("no time, no movement", () => assert.deepEqual(follow({ at: 0.2, speed: 1 }, 1, 0), { at: 0.2, speed: 1 }));

test("the page is followed, but a jump to another part of it is not a journey", () => {
  const still = { at: 1000, speed: 0 };
  const near = glide(still, 1500, 900, 1 / 60);
  assert.ok(near.at > 1000 && near.at < 1100);
  assert.deepEqual(glide(still, 9000, 900, 1 / 60), { at: 9000, speed: 0 });
});
