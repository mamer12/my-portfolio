import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { test } from "node:test";
import ts from "typescript";

const load = async (file) => {
  const source = await readFile(new URL(`../src/lib/i18n/${file}.ts`, import.meta.url), "utf8");
  const { outputText } = ts.transpileModule(source, { compilerOptions: { module: "ESNext", target: "ES2022" } });
  return import(`data:text/javascript,${encodeURIComponent(outputText)}`);
};
const copyOf = async (lang) => Object.assign({}, ...(await Promise.all(["story", "work", "ui"].map((file) => load(`${lang}/${file}`)))));

const [en, ar, { STAGE }, { runsOf }, { pathFor, samePage }] = await Promise.all([copyOf("en"), copyOf("ar"), load("stage"), load("latin"), load("langs")]);

/** Every sentence with its address, such as "scenes.career.beats.0.title". */
const leaves = (value, path = "") =>
  typeof value === "string" ? [[path, value]] : Object.entries(value).flatMap(([key, one]) => leaves(one, path ? `${path}.${key}` : key));
const english = leaves({ ...en, stage: STAGE.en });
const arabic = new Map(leaves({ ...ar, stage: STAGE.ar }));

/** The figures of a sentence as numbers: "10M+" and "10 ملايين" are the same one, and so are "200M+" and "200 مليون". "3D" and "9th" are words. */
const figures = (text) =>
  [...text.matchAll(/(\d[\d,]*)(M\b| ملايين| مليون)?(D\b|th\b)?/g)]
    .filter(([, , , word]) => !word)
    .map(([, digits, million]) => Number(digits.replaceAll(",", "")) * (million ? 1e6 : 1))
    .sort((a, b) => a - b);

test("nothing is missing in either language, and links and passages match", () => {
  assert.deepEqual([...arabic.keys()], english.map(([path]) => path));
});
test("each scene has as many passages in both languages: the 3D counts them", () => {
  const counts = ({ scenes }) => Object.entries(scenes).map(([id, { beats }]) => [id, beats.length]);
  assert.deepEqual(counts(ar), counts(en));
  assert.deepEqual(counts(en), [["career", 5], ["numbers", 4], ["ai", 3], ["skills", 2]]);
  assert.equal(STAGE.en.plates.length, 4);
});
test("every figure and year is the same", () => {
  for (const [path, text] of english) assert.deepEqual(figures(arabic.get(path)), figures(text), path);
});
test("no sentence is empty, and digits are the Western ones everywhere", () => {
  for (const [path, text] of arabic) {
    assert.notEqual(text.trim(), "", path);
    assert.doesNotMatch(text, /[\u0660-\u0669\u06f0-\u06f9\u0640]/, path);
  }
});
/** Terms Arab engineers use in English. Any other Latin name must be on the English site too. */
const TERMS = ["Backend", "Serverless", "Cache", "Logs", "Core", "Banking", "Middleware", "API", "Event-Driven"];
test("Arabic names no product or company that the English site does not name", () => {
  const known = english.map(([, text]) => text).join(" ");
  for (const [path, text] of arabic) {
    const names = runsOf(text).filter(({ latin }) => latin).flatMap((run) => run.text.split(/[\s():]+/).filter(Boolean));
    for (const name of names) assert.ok(TERMS.includes(name) || known.includes(name), `${path}: ${name}`);
  }
});
test("a figure set large is part of its headline", () => {
  for (const { title, figure } of [...en.scenes.numbers.beats, ...ar.scenes.numbers.beats]) assert.ok(title.includes(figure));
});
test("the event pipeline is told as what Mustafa did: its architecture and review, not the running of it", () => {
  for (const [path, text] of [...english, ...arabic]) assert.doesNotMatch(text, /pipeline (that )?handles|pipeline I designed|ويعالج نظام الرسائل|نظام(اً)? (صمّمتُه|يعالج)/, path);
});
test("the claims Mustafa took back stay out", () => {
  for (const [path, text] of [...english, ...arabic]) assert.doesNotMatch(text, /monolith|to the cloud|السحاب|visa|relocat|remote|عن بُعد|تأشيرة/i, path);
});

const latin = (text) => runsOf(text).filter((run) => run.latin).map((run) => run.text);
test("Latin names inside Arabic are cut out whole, without the punctuation around them", () => {
  assert.deepEqual(latin("مع Claude Code وGemini وCodex."), ["Claude Code", "Gemini", "Codex"]);
  assert.deepEqual(latin("شارة في Building effective human-agent teams (beta)."), ["Building effective human-agent teams (beta)"]);
  assert.deepEqual(latin("CI/CD، JWT / OAuth، Node.js."), ["CI/CD", "JWT / OAuth", "Node.js"]);
  assert.deepEqual(runsOf("Dev Factory"), [{ text: "Dev Factory", latin: false }]);
  for (const text of arabic.values()) assert.equal(runsOf(text).map((run) => run.text).join(""), text);
});
test("addresses: English at the root, Arabic under /ar", () => {
  assert.deepEqual(["/", "/#contact", "/cv", "/privacy"].map((page) => pathFor("ar", page)), ["/ar", "/ar#contact", "/ar/cv", "/ar/privacy"]);
  assert.equal(pathFor("en", "/#contact"), "/#contact");
});
test("the language link leads to the same page, or to the first one when there is none", () => {
  assert.deepEqual(["/", "/cv", "/privacy", "/nope", "/arabic"].map((path) => samePage("ar", path)), ["/ar", "/ar/cv", "/ar/privacy", "/ar", "/ar"]);
  assert.deepEqual(["/ar", "/ar/", "/ar/cv", "/ar/nope"].map((path) => samePage("en", path)), ["/", "/", "/cv", "/"]);
});
