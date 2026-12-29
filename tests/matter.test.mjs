import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { test } from "node:test";
import * as THREE from "three";
import ts from "typescript";

// only the joining of parts is tested here, so the material and its shader are left out
const source = await readFile(new URL("../src/components/three/matter.ts", import.meta.url), "utf8");
const bare = source
  .replace(/import \* as THREE from "three";/, `import * as THREE from ${JSON.stringify(import.meta.resolve("three"))};`)
  .replace(/import \{[^}]*\} from "\.\/matter-shader";/, 'const MATTER="",MATTER_COLOUR="",MATTER_VERTEX="",MATTER_VERTEX_HEAD="";')
  .replace(/import \{ patch[^}]*\} from "\.\/kit";/, "const patch=(material)=>material;");
const code = ts.transpileModule(bare, { compilerOptions: { module: "ESNext", target: "ES2022" } }).outputText;
const { build, merge } = await import(`data:text/javascript,${encodeURIComponent(code)}`);

/** Every triangle must look the way its normals do. */
const facesOut = (geometry) => {
  const [position, normal, index] = [geometry.getAttribute("position"), geometry.getAttribute("normal"), geometry.getIndex()];
  const at = (from, i) => new THREE.Vector3().fromBufferAttribute(from, index.getX(i));
  for (let i = 0; i < index.count; i += 3) {
    const [a, b, c] = [at(position, i), at(position, i + 1), at(position, i + 2)];
    const face = b.sub(a).cross(c.sub(a));
    if (face.length() > 1e-9 && face.dot(at(normal, i)) < 0) return false;
  }
  return true;
};

test("joins parts with and without an index, with and without uv", () => {
  const box = new THREE.BoxGeometry(1, 2, 3);
  const loose = new THREE.SphereGeometry(1, 8, 6).toNonIndexed();
  loose.deleteAttribute("uv");
  const joined = merge([{ geometry: box, stuff: "clay" }, { geometry: loose, stuff: "gold", tint: "#ffffff" }]);
  assert.equal(joined.getAttribute("position").count, 24 + loose.getAttribute("position").count);
  assert.equal(joined.getIndex().count, 36 + loose.getAttribute("position").count);
  assert.equal(joined.getAttribute("matter").getX(0), 3);
  assert.equal(joined.getAttribute("matter").getX(24), 0);
  assert.deepEqual([...joined.getAttribute("tint").array.slice(-3)], [1, 1, 1]);
});

test("leaves the caller's geometry as it was", () => {
  const geometry = new THREE.CylinderGeometry(1, 1, 2, 12);
  geometry.deleteAttribute("normal");
  const [points, corners, names] = [[...geometry.getAttribute("position").array], [...geometry.getIndex().array], Object.keys(geometry.attributes)];
  merge([{ geometry, stuff: "wood" }]);
  assert.deepEqual([...geometry.getAttribute("position").array], points);
  assert.deepEqual([...geometry.getIndex().array], corners);
  assert.deepEqual(Object.keys(geometry.attributes), names);
});

test("turns a mirrored copy the right way out", () => {
  const mirrored = new THREE.BoxGeometry(1, 2, 3).scale(-1, 1, 1);
  assert.ok(facesOut(merge([{ geometry: mirrored, stuff: "stone" }])));
});

test("finds worn edges but leaves flat faces alone", () => {
  const bend = (geometry) => Math.max(...Array.from({ length: geometry.getAttribute("matter").count }, (_, i) => geometry.getAttribute("matter").getY(i)));
  assert.ok(bend(merge([{ geometry: new THREE.SphereGeometry(0.02, 16, 12), stuff: "clay" }])) > 0.9);
  assert.ok(bend(merge([{ geometry: new THREE.PlaneGeometry(1, 1, 4, 4), stuff: "clay" }])) < 0.01);
});

test("runs the grain along the longest side", () => {
  const plank = merge([{ geometry: new THREE.BoxGeometry(0.2, 3, 0.1), stuff: "wood" }]);
  assert.deepEqual([...plank.getAttribute("along").array.slice(0, 3)], [0, 1, 0]);
});

test("builds one body and one shadow from the same points", () => {
  const { children } = build({}, [{ geometry: new THREE.BoxGeometry(), stuff: "reed" }], 0.5);
  assert.equal(children.length, 2);
  assert.equal(children[0].geometry, children[1].geometry);
});
