// Loads the site's TypeScript in plain Node, so that the quick tests need neither a build nor a browser.
import { readFile } from "node:fs/promises";
import ts from "typescript";

const SRC = new URL("../src/", import.meta.url);
const compilerOptions = { module: "ESNext", target: "ES2022", jsx: "react-jsx" };
const IMPORT = /(from\s*|import\s*)"((?:@\/|\.)[^"]+)"/g;

const read = async (path) => {
  for (const file of [`${path}.ts`, `${path}/index.ts`]) {
    const source = await readFile(new URL(file, SRC), "utf8").catch(() => null);
    if (source !== null) return [file, source];
  }
  throw new Error(`There is no ${path} in src`);
};

/** A module as a data: address, with the modules it imports packed inside. `mark` makes a fresh copy of it. */
async function pack(path, mark) {
  const [file, source] = await read(path);
  let { outputText } = ts.transpileModule(source, { compilerOptions });
  for (const [whole, before, name] of [...outputText.matchAll(IMPORT)]) {
    const target = name.startsWith("@/") ? name.slice(2) : new URL(name, new URL(file, "file:///")).pathname.slice(1);
    outputText = outputText.replace(whole, `${before}"${await pack(target, mark)}"`);
  }
  return `data:text/javascript,${encodeURIComponent(`${outputText}\n//${mark}`)}`;
}

/** load("lib/content"): a module of src by its path without the ending. */
export const load = async (path, mark = "") => import(await pack(path, mark));
