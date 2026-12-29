import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";
import ts from "typescript";

const source = await readFile(new URL("../src/components/three/horse-gait.ts", import.meta.url), "utf8");
const { outputText } = ts.transpileModule(source, { compilerOptions: { module: "ESNext", target: "ES2022" } });
const { DUTY, LEGS, SINK, STRIDE, hoofAt, placeLeg, swayAt, turn } = await import(`data:text/javascript,${encodeURIComponent(outputText)}`);

const near = (a, b, slack = 1e-6) => assert.ok(Math.abs(a - b) < slack, `${a} is not ${b}`);
/** The joints as he stands: scripts/blender/horse_shape.py */
const LIMBS = {
  fore: { joints: [[0.63, 1.04], [0.455, 0.88], [0.475, 0.462], [0.476, 0.226], [0.549, 0.092]], toe: [0.63, 0] },
  hind: { joints: [[-0.43, 1.16], [-0.34, 0.93], [-0.662, 0.6], [-0.664, 0.244], [-0.588, 0.094]], toe: [-0.51, 0] },
};
/** Follows the bones down from the top of the leg to the tip of the hoof. */
const tipOf = ({ joints, toe }, top, { bones, pastern, hoof }) =>
  [...bones, pastern, hoof].reduce(([f, u], angle, i) => {
    const to = joints[i + 1] ?? toe;
    const [x, y] = turn([to[0] - joints[i][0], to[1] - joints[i][1]], angle);
    return [f + x, u + y];
  }, top);

test("a planted hoof stays on one spot of ground, walking either way", () => {
  for (const leg of LEGS) {
    const land = (leg.offset + 3) * STRIDE;
    const spot = land + hoofAt(land, leg).forward;
    const steps = Array.from({ length: 200 }, (_, i) => land + (STRIDE * DUTY * (i + 0.5)) / 200);
    for (const d of [...steps, ...steps.toReversed()]) {
      const { forward, lift } = hoofAt(d, leg);
      near(d + forward, spot);
      assert.equal(lift, 0);
    }
  }
});

test("the hooves come down one by one, a quarter of a stride apart, hind before fore on each side", () => {
  const landings = LEGS.map((leg) => {
    for (let d = 0; d < STRIDE; d += 1e-4) if (hoofAt(d - 1e-4, leg).lift > 0 && hoofAt(d, leg).lift === 0) return d / STRIDE;
    return 0;
  });
  landings.forEach((at, i) => near(at, i * 0.25, 1e-3));
  assert.deepEqual(LEGS.map(({ end, side }) => `${side} ${end}`), ["l hind", "l fore", "r hind", "r fore"]);
});

test("two or three hooves always carry him", () => {
  for (let d = 0; d < STRIDE; d += 0.003) {
    const down = LEGS.filter((leg) => hoofAt(d, leg).lift === 0).length;
    assert.ok(down === 2 || down === 3, `${down} hooves down at ${d}`);
  }
});

test("nothing jumps, and no hoof goes under the ground", () => {
  const step = 1e-4;
  for (const leg of LEGS) for (let d = -STRIDE; d < STRIDE; d += step) {
    const [a, b] = [hoofAt(d, leg), hoofAt(d + step, leg)];
    for (const key of ["forward", "lift", "roll", "load", "fold"]) near(a[key], b[key], 0.02);
    assert.ok(a.lift >= 0 && a.roll >= -1e-9);
  }
  for (const key of ["rise", "pitch", "nod", "side"]) near(swayAt(0.4)[key], swayAt(0.4 + STRIDE)[key]);
});

test("the bones really bring the hoof there: planted, its tip never moves on the ground", () => {
  for (const leg of LEGS) {
    const limb = LIMBS[leg.end];
    for (let d = 0; d < STRIDE; d += 0.004) {
      const hoof = hoofAt(d, leg);
      // the body rises and falls, and the shoulder blade swings
      const top = [limb.joints[0][0] + (leg.end === "fore" ? hoof.forward * 0.1 : 0), limb.joints[0][1] - SINK + swayAt(d).rise * 0.014];
      const turns = placeLeg(limb, leg.end, hoof, top);
      const [f, u] = tipOf(limb, top, turns);
      near(f, limb.toe[0] + hoof.forward, 0.004);
      near(u, hoof.lift, 0.004);
      assert.ok(Math.max(...turns.bones.map(Math.abs)) < 1.5, "no bone turns right over");
    }
  }
});
