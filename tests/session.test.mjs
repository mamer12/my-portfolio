import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { test } from "node:test";
import ts from "typescript";

const source = ts.transpileModule(await readFile(new URL("../src/lib/session.ts", import.meta.url), "utf8"), { compilerOptions: { module: "ESNext", target: "ES2022" } }).outputText;
const { recall, keep } = await import(`data:text/javascript,${encodeURIComponent(source)}`);

test("a note is kept and forgotten", () => {
  const notes = new Map();
  globalThis.window = { sessionStorage: { getItem: (key) => notes.get(key) ?? null, setItem: (key, value) => notes.set(key, value), removeItem: (key) => notes.delete(key) } };
  keep("a", "1");
  assert.equal(recall("a"), "1");
  keep("a", null);
  assert.equal(recall("a"), null);
});
test("a browser that blocks site data only forgets", () => {
  const blocked = { get sessionStorage() { throw new DOMException("denied", "SecurityError"); } };
  for (const window of [blocked, { sessionStorage: null }, {}]) {
    globalThis.window = window;
    assert.doesNotThrow(() => { keep("a", "1"); keep("a", null); });
    assert.equal(recall("a"), null);
  }
});
