// Prints the CV: the public PDFs in both languages from their pages, and the versions in docs/cv.
// Usage: npm run dev, then npm run cv. Or only some: npm run cv -- en ar
import { mkdir, readFile, writeFile } from "node:fs/promises";
import { chromium } from "playwright";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { load } from "./cv/component.mjs";

const site = process.env.SITE_URL ?? "http://localhost:3111";
const { Paper } = await load("components/sections/cv");
const { copyFor } = await load("lib/i18n");

/** Other arrangements of the English CV, for sending only: docs is not in git, and no page shows them. */
const versions = JSON.parse(await readFile("docs/cv/versions.json", "utf8").catch((error) => {
  if (error.code === "ENOENT") return "{}";
  throw error;
}));
const sent = Object.entries(versions).map(([name, plan]) => ({
  name,
  page: "/cv",
  lang: "en",
  plan,
  title: `Mustafa Al-Mosuli, CV, ${plan.headline.replace(/^.*: /, "")}`,
  path: `docs/cv/Mustafa-Al-Mosuli-CV-${plan.file}.pdf`,
}));
const PAPERS = [
  { name: "en", page: "/cv", lang: "en", title: "Mustafa Al-Mosuli, CV", path: "public/assets/files/Mustafa-Al-Mosuli-CV.pdf" },
  { name: "ar", page: "/ar/cv", lang: "ar", title: "مصطفى الموصلي، السيرة الذاتية", path: "public/assets/files/Mustafa-Al-Mosuli-CV-ar.pdf" },
  ...sent,
];

/* The site's font can change its weight, and Chrome can only draw such a font into a PDF as shapes. These are
   cuts of the same font at the two weights the CV uses (made with fontTools), so that the PDF holds a real font. */
const RANGES = { latin: "U+0000-00FF, U+2000-206F", arabic: "U+0600-06FF" };
const faces = await Promise.all(Object.entries(RANGES).flatMap(([script, range]) => [400, 600].map(async (weight) => {
  const font = await readFile(new URL(`cv/${script}-${weight}.woff2`, import.meta.url), "base64");
  return `@font-face { font-family: "CV"; font-weight: ${weight}; src: url(data:font/woff2;base64,${font}); unicode-range: ${range}; }`;
})));

const literal = (words) => `<FEFF${[...Buffer.from(words, "utf16le").swap16()].map((byte) => byte.toString(16).padStart(2, "0")).join("").toUpperCase()}>`;

/** Chrome names itself as the creator. The author takes that place, in the same number of bytes, so the file stays valid. */
function signed(pdf, author) {
  const text = pdf.toString("latin1");
  const [creator] = text.match(/\/Creator \((?:\\.|[^\\)])*\)/) ?? [];
  if (!creator) throw new Error("The PDF has no creator to replace");
  const wanted = `/Author ${literal(author)}`;
  if (wanted.length > creator.length) throw new Error("The author does not fit");
  return Buffer.from(text.replace(creator, () => wanted.padEnd(creator.length)), "latin1");
}

async function print(browser, { page: address, lang, plan, title, path }) {
  const page = await browser.newPage();
  // without the site's own scripts, which would put its title and words back
  await page.route((url) => url.pathname.endsWith(".js"), (route) => route.abort());
  const answer = await page.goto(`${site}${address}`, { waitUntil: "load" });
  if (!answer?.ok()) throw new Error(`${address} answered ${answer?.status()}`);
  await page.addStyleTag({ content: `${faces.join("\n")} .cv { font-family: "CV" !important; } nextjs-portal { display: none !important; }` });
  const markup = plan ? renderToStaticMarkup(createElement(Paper, { lang, plan })) : null;
  await page.evaluate(async ([html, name]) => {
    if (html) document.querySelector(".cv").outerHTML = html;
    document.title = name;
    await Promise.all([...document.fonts].filter((font) => font.family.includes("CV")).map((font) => font.load()));
    await document.fonts.ready;
  }, [markup, title]);
  const pdf = await page.pdf({ preferCSSPageSize: true, tagged: true });
  await page.close();
  await writeFile(path, signed(pdf, copyFor(lang).person.name));
  console.log(path);
}

const wanted = process.argv.slice(2);
await mkdir("docs/cv", { recursive: true });
const browser = await chromium.launch({ channel: process.env.CV_BROWSER ?? "chrome" });
try {
  for (const paper of PAPERS) if (wanted.length === 0 || wanted.includes(paper.name)) await print(browser, paper);
} finally {
  await browser.close();
}
