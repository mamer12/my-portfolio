// Loads a component of src in plain Node, with every module it needs, so a page can be drawn that the site does not serve.
import { mkdir, readFile, writeFile } from "node:fs/promises";
import { dirname, relative, resolve } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import ts from "typescript";

const ROOT = fileURLToPath(new URL("../../", import.meta.url));
const OUT = resolve(ROOT, "node_modules/.cache/cv");
const compilerOptions = { module: "ESNext", target: "ES2022", jsx: "react-jsx" };

async function read(path) {
  for (const file of [`${path}.tsx`, `${path}.ts`, `${path}/index.ts`]) {
    const source = await readFile(resolve(ROOT, "src", file), "utf8").catch(() => null);
    if (source !== null) return [file, source];
  }
  throw new Error(`There is no ${path} in src`);
}

async function compile(path, done) {
  if (done.has(path)) return done.get(path);
  const [file, source] = await read(path);
  const out = resolve(OUT, file.replace(/\.tsx?$/, ".mjs"));
  done.set(path, out);
  let { outputText } = ts.transpileModule(source, { compilerOptions });
  outputText = outputText.replace(/import\s*"[^"]+\.css";/g, "");
  for (const [whole, before, name] of outputText.matchAll(/(from\s*)"((?:@\/|\.)[^"]+)"/g)) {
    const target = name.startsWith("@/") ? name.slice(2) : relative(ROOT, resolve(ROOT, dirname(file), name));
    const made = relative(dirname(out), await compile(target, done));
    outputText = outputText.replace(whole, `${before}"${made.startsWith(".") ? made : `./${made}`}"`);
  }
  await mkdir(dirname(out), { recursive: true });
  await writeFile(out, outputText);
  return out;
}

export const load = async (path) => import(pathToFileURL(await compile(path, new Map())).href);
