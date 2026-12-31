import assert from "node:assert/strict";
import { access, readFile, readdir } from "node:fs/promises";
import { execFile } from "node:child_process";
import { promisify } from "node:util";
import { test } from "node:test";
import { load } from "./load.mjs";

const ROOT = new URL("../", import.meta.url);
const text = (path) => readFile(new URL(path, ROOT), "utf8");
const [meta, { copyFor }, content, { default: sitemap }, { articles }] = await Promise.all(["app/metadata", "lib/i18n", "lib/content", "app/sitemap", "lib/articles"].map((path) => load(path)));
const { site } = content;
const LANGS = ["en", "ar"];

test("each page names itself, not the first page, to search engines and in shared links", () => {
  for (const lang of LANGS) {
    const base = lang === "ar" ? "/ar" : "";
    for (const [page, data] of [["", meta.metadataFor(lang)], ["/cv", meta.cvMetadata(lang)], ["/privacy", meta.privacyMetadata(lang)]]) {
      const address = `${site.url}${base}${page}`;
      assert.equal(data.alternates.canonical, address);
      assert.equal(data.openGraph.url, address);
      assert.equal(data.openGraph.title, data.twitter.title);
      assert.equal(data.openGraph.description, data.twitter.description);
      assert.equal(data.openGraph.locale, lang === "ar" ? "ar_IQ" : "en_GB");
      assert.deepEqual(data.alternates.languages, { en: `${site.url}${page}`, ar: `${site.url}/ar${page}`, "x-default": `${site.url}${page}` });
    }
    assert.ok(meta.privacyMetadata(lang).openGraph.title.startsWith(copyFor(lang).privacy.title));
    assert.ok(meta.cvMetadata(lang).openGraph.title.startsWith(copyFor(lang).cv.title));
  }
});
test("a missing page has no canonical address, no other language and nothing to share", () => {
  assert.deepEqual(meta.missingMetadata.alternates, {});
  assert.equal(meta.missingMetadata.openGraph, null);
  for (const lang of LANGS) assert.ok(meta.missingMetadata.title.absolute.includes(copyFor(lang).ui.missing.title));
});
test("the site map lists the public pages in both languages", () => {
  assert.deepEqual(sitemap().map(({ url }) => url), ["", "/ar", "/cv", "/ar/cv", "/privacy", "/ar/privacy", "/writing/dev-factory"].map((path) => `${site.url}${path}`));
});
test("search engines may show the résumé page, and it describes itself", () => {
  for (const lang of LANGS) {
    const page = meta.cvMetadata(lang);
    assert.equal(page.robots, undefined);
    assert.ok(page.title.includes(copyFor(lang).person.role));
    assert.notEqual(page.description, copyFor(lang).seo.description);
  }
});
test("an article is only offered in the language it is written in", () => {
  for (const article of Object.values(articles)) {
    const page = meta.articleMetadata(article);
    const address = `${site.url}${article.path}`;
    assert.deepEqual(page.alternates, { canonical: address });
    assert.equal(page.openGraph.type, "article");
    assert.equal(page.openGraph.url, address);
    assert.equal(page.openGraph.publishedTime, article.published);
    assert.ok(article.description.length <= 160, "search engines cut longer descriptions");
    assert.equal(sitemap().find(({ url }) => url === address).alternates, undefined);
  }
});
test("every picture shown without 3D has a small version for phones", async () => {
  const stills = (await readdir(new URL("public/art/", ROOT))).filter((file) => /^still-[a-z]+\.webp$/.test(file));
  assert.equal(stills.length, 8);
  for (const still of stills) await assert.doesNotReject(access(new URL(`public/art/${still.replace(".webp", "-s.webp")}`, ROOT)), still);
});
test("one theme colour everywhere", async () => {
  const manifest = JSON.parse(await text("public/site.webmanifest"));
  const [, background] = (await text("src/styles/tokens.css")).match(/--bg: (#\w+)/);
  assert.deepEqual([manifest.theme_color, manifest.background_color, meta.viewport.themeColor], [background, background, background]);
});
test("places in the structured data are places", () => {
  assert.deepEqual(content.roles.map(({ id }) => copyFor("en").roles[id].place), ["Baghdad, Iraq", "Baghdad, Iraq", "Baghdad, Iraq", "United States"]);
  assert.deepEqual(content.roles.map(({ id }) => copyFor("ar").roles[id].place), ["بغداد، العراق", "بغداد، العراق", "بغداد، العراق", "الولايات المتحدة"]);
});

/** Every file the pages, styles and manifest ask for by a fixed name. The 3D builds other names from parts. */
test("every public file that is named exists", async () => {
  const files = (await readdir(new URL("src/", ROOT), { recursive: true })).filter((file) => /\.(tsx?|css)$/.test(file));
  const sources = await Promise.all([...files.map((file) => `src/${file}`), "public/site.webmanifest", "next.config.ts"].map(text));
  const named = new Set(sources.flatMap((source) => [...source.matchAll(/["'(](\/(?:art|assets|cursors|people|work)\/[\w./-]+\.\w+|\/[\w-]+\.(?:png|ico|jpg|webmanifest))["')]/g)].map(([, path]) => path)));
  for (const { picture, share } of Object.values(articles)) named.add(picture.src).add(share);
  for (const { image, video } of content.projects) [image, `${video}.mp4`].forEach((path) => named.add(path));
  assert.ok(named.size > 12);
  const redirected = ["/assets/files/MustafaAmer.pdf", "/assets/files/CV.pdf"];
  for (const path of named) if (!redirected.includes(path)) await assert.doesNotReject(access(new URL(`public${path}`, ROOT)), path);
});

/* ---------- the printed résumés: tests/cv.test.mjs reads them in full ---------- */

/** Facts and figures only: the résumé may word and arrange them in its own way. */
const numbers = (words) => new Set([...words.normalize("NFKC").matchAll(/\d[\d,]*/g)].map(([digits]) => digits.replace(/,$/, "")));
const printed = async (lang) => (await promisify(execFile)("pdftotext", ["-layout", new URL(`public${site.resumeUrl[lang]}`, ROOT).pathname, "-"])).stdout;
const skip = await printed("en").then(() => false, () => "pdftotext (poppler) is not installed");

for (const lang of LANGS) {
  test(`${lang}: every figure and year of the work is in the résumé file`, { skip }, async () => {
    const { roles } = copyFor(lang);
    const paper = numbers(await printed(lang));
    const wanted = numbers(Object.values(roles).flatMap(({ period, highlights }) => [period, ...highlights]).concat(content.graduated).join(" \n "));
    assert.ok(wanted.size > 8);
    assert.deepEqual([...wanted].filter((figure) => !paper.has(figure)), [], "The PDF is older than the copy: npm run cv");
  });
}
test("the résumé files claim nothing Mustafa took back", { skip }, async () => {
  for (const lang of LANGS) assert.doesNotMatch(await printed(lang), /monolith|to the cloud/i);
});
