// Reads the printed CVs the way a hiring system does, and compares them with the copy. npm run cv prints them again.
import assert from "node:assert/strict";
import { execFile } from "node:child_process";
import { access, readFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import { promisify } from "node:util";
import { test } from "node:test";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { load as loadComponent } from "../scripts/cv/component.mjs";
import { load } from "./load.mjs";

const { Paper } = await loadComponent("components/sections/cv");

const [{ copyFor }, content, cv] = await Promise.all(["lib/i18n", "lib/content", "lib/cv"].map((path) => load(path)));
const { site, roles, projects, academy } = content;
const run = async (command, ...args) => (await promisify(execFile)(command, args)).stdout;
const file = (path) => fileURLToPath(new URL(`../${path}`, import.meta.url));
const there = (path) => access(path).then(() => true, () => false);

/** Programs that read a PDF. One that is not installed is skipped; pypdfium2 is the reader inside Chrome. */
const PDFIUM = "import sys, pypdfium2 as p\nfor page in p.PdfDocument(sys.argv[1]): print(page.get_textpage().get_text_bounded())";
const READERS = {
  pdftotext: (pdf) => run("pdftotext", pdf, "-"),
  "pdftotext -layout": (pdf) => run("pdftotext", "-layout", pdf, "-"),
  ghostscript: (pdf) => run("gs", "-q", "-dNOPAUSE", "-dBATCH", "-sDEVICE=txtwrite", "-sOutputFile=-", pdf),
  pdfium: (pdf) => run("python3", "-B", "-c", PDFIUM, pdf),
};
/** Versions kept on this computer only. Elsewhere just the general CV is tested. */
const versions = JSON.parse(await readFile(file("docs/cv/versions.json"), "utf8").catch(() => "{}"));
const PLANS = { general: cv.GENERAL_PLAN, ...versions };
const PAPERS = {
  general: file(`public${site.resumeUrl.en}`),
  ...Object.fromEntries(Object.entries(versions).map(([version, plan]) => [version, file(`docs/cv/Mustafa-Al-Mosuli-CV-${plan.file}.pdf`)])),
};
const ARABIC = file(`public${site.resumeUrl.ar}`);
const [english] = Object.values(PAPERS);
const missing = Object.fromEntries(await Promise.all(Object.entries(READERS).map(async ([name, read]) => [name, await read(english).then(() => false, () => `${name} is not installed`)])));

const flat = (text) => text.normalize("NFKC").replace(/[\u00ad\u200b-\u200f\u202a-\u202e\u2066-\u2069\ufeff]/g, "").replace(/-\s*\n\s*/g, "-").replace(/\s+/g, " ").trim();
const pointsIn = (lang, version, id) => {
  const points = { ...cv.cvCopyFor(lang).points, ...PLANS[version].points };
  return cv.pointsOf(id, PLANS[version]).map((point) => points[point] ?? copyFor(lang).roles[id].highlights[cv.NAMES[id].indexOf(point)]);
};

/** Everything on the paper that a hiring system looks for, in the order it must come out. */
function expected(lang, version) {
  const { person, education, comma, stack, roles: words, projects: made } = copyFor(lang);
  const { labels, dates, terms, skills, graduated } = cv.cvCopyFor(lang);
  const plan = PLANS[version];
  return [
    person.name, plan.headline ?? person.role, person.location, site.email, site.phone, site.socials.linkedin, site.socials.github, site.url, ...(plan.note ? [plan.note] : []),
    labels.profile, plan.profile ?? person.summary,
    labels.experience, ...roles.flatMap(({ id }) => [`${words[id].title}${comma}${words[id].company}`, words[id].place, dates(words[id].period), terms[id], ...pointsIn(lang, version, id)]),
    labels.skills, ...plan.skills.map((group) => (group === "own" ? plan.own : skills[group] ?? stack[group])).filter(Boolean).flatMap(({ label, items }) => [`${label}:`, ...items]),
    labels.projects, ...plan.projects.flatMap((id) => [projects.find((project) => project.id === id).title, made[id].summary]),
    labels.languages, education.languages,
    labels.education, `${education.degree}${comma}${education.school}`, graduated,
    ...(plan.courses === false ? [] : [labels.academy, ...[...academy.badges, ...academy.courses].map(({ name }) => name)]),
  ].map((words) => flat(cv.unmarked(words)));
}

/** The first thing that is absent, cut in two or out of place. */
function firstLost(text, wanted) {
  let at = 0;
  for (const words of wanted) {
    const next = text.indexOf(words, at);
    if (next < 0) return `"${words}" after "${text.slice(Math.max(0, at - 40), at)}"`;
    at = next + words.length;
  }
  return null;
}

test("each point of the work has one name", () => {
  for (const { id } of roles) for (const lang of ["en", "ar"]) assert.equal(cv.NAMES[id].length, copyFor(lang).roles[id].highlights.length, id);
});
test("the tighter English points keep every figure of the points on the site", () => {
  const { points } = cv.cvCopyFor("en");
  const figures = (text) => (text.match(/\d[\d,]*\+?%?/g) ?? []).join(" ");
  for (const { id } of roles) cv.NAMES[id].forEach((name, index) => {
    if (points[name]) assert.equal(figures(points[name]), figures(copyFor("en").roles[id].highlights[index]), name);
  });
});
test("a version may say a point in its own words, with the same figures", () => {
  const figures = (text) => (text.match(/\d[\d,]*\+?%?/g) ?? []).join(" ");
  for (const [version, { points = {} }] of Object.entries(PLANS)) for (const [name, text] of Object.entries(points)) {
    const role = roles.find(({ id }) => cv.NAMES[id].includes(name));
    assert.ok(role, `${version}: no point is called ${name}`);
    assert.equal(figures(text), figures(copyFor("en").roles[role.id].highlights[cv.NAMES[role.id].indexOf(name)]), `${version} ${name}`);
  }
});
test("the paper shows a version's own words and note, and leaves out the courses when told to", async () => {
  const plan = { ...cv.GENERAL_PLAN, points: { cache: "Own words, 50%." }, note: "A note.", courses: false };
  const paper = renderToStaticMarkup(createElement(Paper, { lang: "en", plan })).replace(/<[^>]+>/g, "");
  const general = renderToStaticMarkup(createElement(Paper, { lang: "en" })).replace(/<[^>]+>/g, "");
  const { academy: heading } = cv.cvCopyFor("en").labels;
  assert.ok(paper.includes("Own words, 50%.") && paper.includes("A note.") && !paper.includes(heading));
  assert.ok(general.includes(heading) && !general.includes("Own words"));
});
test("every version tells the whole story: it only changes the order", () => {
  for (const version of Object.keys(PLANS)) {
    for (const { id } of roles) assert.deepEqual([...cv.pointsOf(id, PLANS[version])].sort(), [...cv.NAMES[id]].sort(), `${version} ${id}`);
    assert.deepEqual([...PLANS[version].projects].sort(), projects.map(({ id }) => id).sort());
  }
});

for (const [version, pdf] of Object.entries(PAPERS)) {
  const absent = (await there(pdf)) ? false : "not printed on this computer: npm run cv";
  for (const [name, read] of Object.entries(READERS)) {
    test(`${version}: ${name} reads every fact whole and in order`, { skip: absent || missing[name] }, async () => {
      assert.equal(firstLost(flat(await read(pdf)), expected("en", version)), null);
    });
  }
}

/** pdftotext turns the joined letters lam and alef around, and marks each change of direction. Neither is a lost word. */
const arabicWords = (text) => flat(text.replace(/[\u202a-\u202e]/g, " "))
  .replace(/[لاأإآ]{2,}/g, (run) => [...run].sort().join(""))
  .replace(/(\p{Script=Arabic})(?=[A-Za-z0-9])/gu, "$1 ")
  .split(/[\s،:.()/%•–]+/).filter(Boolean);
test("ar: pdftotext finds every word of the paper", { skip: missing.pdftotext }, async () => {
  const paper = new Set(arabicWords(await READERS.pdftotext(ARABIC)));
  assert.deepEqual(arabicWords(expected("ar", "general").join(" ")).filter((word) => !paper.has(word)), []);
});

const ADDRESSES = [`mailto:${site.email}`, `tel:${site.phoneHref}`, site.socials.linkedin, site.socials.github, site.url];
for (const [name, pdf] of Object.entries({ ...PAPERS, ar: ARABIC })) {
  test(`${name}: two pages, clean details, and only the right links`, { skip: missing.pdftotext || ((await there(pdf)) ? false : "not printed") }, async () => {
    const [info, urls, fonts] = await Promise.all([run("pdfinfo", pdf), run("pdfinfo", "-url", pdf), run("pdffonts", pdf)]);
    assert.match(info, /^Pages:\s+2$/m);
    assert.match(info, /^Tagged:\s+yes$/m);
    assert.match(info, new RegExp(`^Author:\\s+${copyFor(name === "ar" ? "ar" : "en").person.name}$`, "m"));
    assert.doesNotMatch(info, /Headless|Mozilla/);
    assert.doesNotMatch(fonts, /Type 3/);
    const repos = PLANS[name === "ar" ? "general" : name].projects.map((id) => projects.find((project) => project.id === id).repo);
    const plain = (address) => address.replace(/\/$/, "");
    assert.deepEqual([...urls.matchAll(/Annotation\s+(\S+)/g)].map(([, address]) => plain(address)), [...ADDRESSES, ...repos].map(plain));
  });
}
