import assert from "node:assert/strict";
import test from "node:test";
import { load } from "./load.mjs";

const { THICK, shellOf, sliceAt, wayOut } = await load("lib/body");

/** A round post, 0.3 thick each way and 1 tall. */
const post = shellOf(Array.from({ length: 2400 }, (_, i) => {
  const angle = (i % 24) * (Math.PI / 12);
  return [Math.cos(angle) * 0.15, (Math.floor(i / 24) / 100) * 1, Math.sin(angle) * 0.15];
}));

test("the outline is as wide as the body, at every height", () => {
  for (let y = THICK; y < 0.95; y += 0.05) {
    const { deep, wide } = sliceAt(post, y);
    assert.ok(Math.abs(deep - 0.15) < 0.01 && Math.abs(wide - 0.15) < 0.01);
  }
});

test("there is nothing to avoid above, below or beside the body", () => {
  assert.equal(sliceAt(post, 1.2), null);
  assert.equal(wayOut(post, [0, -0.3, 0], 0.05, 1), null);
  assert.equal(wayOut(post, [-0.25, 0.5, 0], 0.05, 1), null);
});

test("a hand inside the body comes out exactly at its surface", () => {
  for (const [x, z] of [[-0.05, 0.02], [0, 0.1], [0.05, 0.05], [-0.1, -0.1]]) for (const side of [1, -1]) {
    const [dx, dz] = wayOut(post, [x, 0.5, z], 0.05, side);
    assert.ok(Math.abs(Math.hypot(x + dx, z + dz) - 0.2) < 0.012);
  }
});

test("each hand comes out in front or on its own side, never behind his back", () => {
  for (const side of [1, -1]) {
    const [dx, dz] = wayOut(post, [0, 0.5, 0], 0.05, side);
    assert.ok(dx < 0);
    assert.ok(dz * side > 0);
  }
});

test("a hand that moves through him is led round him without a jump", () => {
  let last = null;
  for (let t = 0; t <= 1; t += 0.01) {
    const [x, z] = [-0.3 * t, 0.3 * (1 - t) - 0.02];
    const out = wayOut(post, [x, 0.5, z], 0.05, 1) ?? [0, 0];
    const now = [x + out[0], z + out[1]];
    if (last) assert.ok(Math.hypot(now[0] - last[0], now[1] - last[1]) < 0.02);
    last = now;
  }
});

test("loose ends are not a body", () => {
  assert.equal(shellOf([[0, 0, 0]]), null);
});
