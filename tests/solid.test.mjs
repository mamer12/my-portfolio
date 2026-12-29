import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { test } from "node:test";
import ts from "typescript";

const source = await readFile(new URL("../src/lib/solid.ts", import.meta.url), "utf8");
const code = ts.transpileModule(source, { compilerOptions: { module: "ESNext", target: "ES2022" } }).outputText;
const { inflate } = await import(`data:text/javascript,${encodeURIComponent(code)}`);

const picture = (columns, rows, isSolid) => ({ columns, rows, solid: Array.from({ length: columns * rows }, (_, i) => (isSolid(i % columns, Math.floor(i / columns)) ? 1 : 0)) });
const limb = picture(23, 60, (x, y) => x > 1 && x < 21 && y > 1 && y < 58);
const list = ({ points }) => Array.from({ length: points.length / 3 }, (_, i) => points.slice(i * 3, i * 3 + 3));

test("a body has no holes: no edge is left open", () => {
  const { faces } = inflate(limb, { radius: 10, depth: 1 });
  const edges = new Map();
  for (let i = 0; i < faces.length; i += 3) {
    const t = faces.slice(i, i + 3);
    if (new Set(t).size < 3) continue;
    t.forEach((a, k) => { const b = t[(k + 1) % 3]; const key = [Math.min(a, b), Math.max(a, b)].join(); edges.set(key, (edges.get(key) ?? 0) + 1); });
  }
  assert.ok([...edges.values()].every((count) => count % 2 === 0));
});
test("a limb is round and as deep behind as in front", () => {
  const z = list(inflate(limb, { radius: 9.5, depth: 1 })).filter(([, y]) => y === 30);
  const front = Math.max(...z.map((p) => p[2]));
  assert.ok(front > 0.95 && front <= 1);
  assert.equal(Math.min(...z.map((p) => p[2])), -front);
  const side = z.find(([x, , depth]) => x === 4 && depth > 0)[2];
  assert.ok(side > 0.4 && side < 0.9);
});
test("narrow parts are thinner than wide ones", () => {
  const top = Math.max(...list(inflate(limb, { radius: 19, depth: 1 })).map((p) => p[2]));
  assert.ok(top < 0.6);
});
test("a skirt stays full down to the hem, a closed end does not", () => {
  const at = (rounding) => list(inflate(limb, rounding)).find(([x, y, z]) => x === 11 && y === 56 && z > 0)[2];
  assert.ok(at({ radius: 9, depth: 1, openFrom: 30 }) > 0.9);
  assert.ok(at({ radius: 9, depth: 1 }) < 0.8);
});
test("nothing in, nothing out", () => assert.equal(inflate(picture(5, 5, () => false), { radius: 2, depth: 1 }).faces.length, 0));
