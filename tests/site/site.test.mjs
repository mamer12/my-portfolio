// Checks a built site in a browser: npm run build, npm start, then npm run test:site. SITE_URL points it elsewhere.
// No message is ever sent: every request to the mail service is answered here.
import assert from "node:assert/strict";
import { after, before, describe, test } from "node:test";
import { chromium } from "playwright";

const SITE = process.env.SITE_URL ?? "http://localhost:3111";
const MAIL = /^https:\/\/([\w-]+\.)*emailjs\.com\//;
const LANGS = [
  { lang: "en", home: "/", base: "", dir: "ltr", other: "/ar", title: "Building something people", missing: "This tablet is missing." },
  { lang: "ar", home: "/ar", base: "/ar", dir: "rtl", other: "/", title: "عندك نظام", missing: "اللوح الذي تبحث عنه مفقود." },
];
const get = (path) => fetch(`${SITE}${path}`, { redirect: "manual" });

let browser;
before(async () => {
  browser = await chromium.launch({ channel: process.env.CV_BROWSER ?? "chrome", args: ["--enable-gpu", "--use-angle=gl", "--ignore-gpu-blocklist"] });
});
after(() => browser?.close());

/** A page without 3D, which none of these tests needs, and with a mail service of our own. */
async function visit(path, { answer = (route) => route.fulfill({ status: 200, body: "OK" }), ...options } = {}) {
  const context = await browser.newContext({ viewport: { width: 1280, height: 900 }, reducedMotion: "reduce", ...options });
  const page = await context.newPage();
  const letters = [];
  await context.route(MAIL, (route) => { letters.push(route.request().postData()); return answer(route, letters.length); });
  return { page, letters, open: () => page.goto(`${SITE}${path}`, { waitUntil: "load" }), close: () => context.close() };
}

describe("answers", { concurrency: true }, () => {
  test("headers", async () => {
    const { headers } = await get("/");
    assert.equal(headers.get("x-powered-by"), null);
    assert.equal(headers.get("content-security-policy"), "frame-ancestors 'none'");
    assert.match(headers.get("content-security-policy-report-only"), /default-src 'self'.*object-src 'none'/);
    assert.equal(headers.get("x-content-type-options"), "nosniff");
  });
  test("the old résumé addresses lead to the new file", async () => {
    for (const old of ["/assets/files/MustafaAmer.pdf", "/assets/files/CV.pdf"]) {
      const answer = await get(old);
      assert.equal(answer.status, 307);
      const file = await fetch(new URL(answer.headers.get("location"), SITE));
      assert.equal(file.headers.get("content-type"), "application/pdf");
    }
  });
  test("a wrong address: 404, noindex once, nothing that points to the first page as its original", async () => {
    for (const path of ["/nope", "/ar/nope", "/ar/a/b"]) {
      const answer = await get(path);
      const html = await answer.text();
      assert.equal(answer.status, 404);
      const visible = html.replace(/<script[\s\S]*?<\/script>/g, "");
      for (const { missing } of LANGS) assert.ok(visible.includes(missing), path);
      assert.deepEqual(visible.match(/<meta name="robots"[^>]*>/g), ['<meta name="robots" content="noindex"/>']);
      assert.doesNotMatch(visible, /rel="canonical"|hreflang="x-default"|og:url/i);
    }
  });
  test("the article: its words and its author are in the HTML, and the first page leads to it", async () => {
    const path = "/writing/dev-factory";
    const answer = await get(path);
    const html = await answer.text();
    assert.equal(answer.status, 200);
    assert.equal(html.match(/<h1/g).length, 1);
    assert.ok(html.includes("Now an agent is only finished when its records say so."));
    assert.doesNotMatch(html, /<link rel="alternate" hrefLang/i);
    const data = [...html.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)].map(([, json]) => JSON.parse(json));
    const [person, post] = ["Person", "BlogPosting"].map((type) => data.find((one) => one["@type"] === type));
    assert.equal(post.author["@id"], person["@id"]);
    for (const { home } of LANGS) assert.ok((await (await get(home)).text()).includes(`href="${path}"`), home);
  });
  test("the words, the way to write and both languages are in the HTML itself", async () => {
    for (const { home, base, lang, dir, title, other } of LANGS) {
      const html = (await (await get(home)).text()).replace(/<script(?! type="application)[\s\S]*?<\/script>/g, "");
      assert.ok(html.includes(`<html lang="${lang}" dir="${dir}"`));
      for (const word of [title, "mailto:", `href="${base}/privacy"`]) assert.ok(html.includes(word), word);
      const [footer] = html.match(/<footer[\s\S]*<\/footer>/);
      assert.ok(footer.includes(`href="${other}"`) && footer.includes('href="#top"'));
      const data = [...html.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)].map(([, json]) => { assert.ok(!json.includes("<")); return JSON.parse(json); });
      assert.deepEqual(data.map((one) => one["@type"]), ["Person", "WebSite"]);
    }
  });
});

describe("without JavaScript on a phone", { concurrency: true }, () => {
  for (const { home, other, lang, title } of LANGS) {
    test(lang, async () => {
      const { page, open, close } = await visit(home, { javaScriptEnabled: false, viewport: { width: 390, height: 844 } });
      await open();
      assert.ok(await page.getByText(title).isVisible());
      assert.equal(await page.locator(".contact-form").isVisible(), false);
      assert.ok(await page.locator('.direct a[href^="mailto:"]').isVisible());
      const link = page.locator(`footer a[hreflang]`);
      assert.ok(await link.isVisible());
      await link.click();
      assert.equal(new URL(page.url()).pathname, other);
      await close();
    });
  }
});

describe("the contact form", { concurrency: true }, () => {
  const fill = async (page, message = "Line one\nline two") => {
    await page.fill("[name=from_name]", "Test");
    await page.fill("[name=reply_to]", "test@example.com");
    await page.fill("[name=message]", message);
  };
  const press = (page) => page.click(".contact-form [type=submit]");
  const reaches = (page, state) => page.waitForSelector(`.contact-form[data-state=${state}]`, { timeout: 8000 });

  for (const { home, lang } of LANGS) {
    test(`${lang}: faults, refusal, second try, success`, async () => {
      const { page, letters, open, close } = await visit(home, { answer: (route, n) => route.fulfill({ status: n === 1 ? 500 : 200, body: "" }) });
      await open();
      await press(page);
      assert.equal(await page.locator(".field-fault:not(:empty)").count(), 3);
      assert.equal(await page.evaluate(() => document.activeElement.getAttribute("name")), "from_name");
      await fill(page);
      await press(page);
      await reaches(page, "error");
      assert.ok(await page.locator('.contact-note a[href^="mailto:"]').isVisible());
      assert.equal(await page.inputValue("[name=message]"), "Line one\nline two");
      await press(page);
      await reaches(page, "success");
      assert.equal(letters.length, 2);
      assert.deepEqual(await page.locator(".field :is(input, textarea)").evaluateAll((fields) => fields.map(({ value }) => value)), ["", "", ""]);
      await close();
    });
  }
  test("a filled trap sends nothing and never claims success", async () => {
    const { page, letters, open, close } = await visit("/");
    await open();
    await fill(page);
    await page.evaluate(() => { document.querySelector(".trap input").value = "Acme"; });
    await press(page);
    await reaches(page, "error");
    assert.ok(await page.locator('.contact-note a[href^="mailto:"]').isVisible());
    assert.equal(letters.length, 0);
    await close();
  });
  test("words written while the letter is on its way stay", async () => {
    let let_go;
    const wait = new Promise((resolve) => { let_go = resolve; });
    const { page, open, close } = await visit("/", { answer: async (route) => { await wait; await route.fulfill({ status: 200, body: "OK" }); } });
    await open();
    await fill(page);
    await press(page);
    await reaches(page, "loading");
    await page.fill("[name=message]", "One more thing");
    let_go();
    await reaches(page, "success");
    assert.equal(await page.inputValue("[name=message]"), "One more thing");
    assert.equal(await page.inputValue("[name=from_name]"), "");
    await close();
  });
  test("no answer: the request stops, and the page says the letter may have arrived until the next answer", async () => {
    const { page, letters, open, close } = await visit("/", { answer: () => {} });
    const stopped = page.waitForEvent("requestfailed", (request) => MAIL.test(request.url()));
    await page.clock.install();
    await open();
    await fill(page);
    await press(page);
    await reaches(page, "loading");
    await page.waitForTimeout(200);
    await page.clock.fastForward(15000);
    await stopped;
    await reaches(page, "error");
    const told = await page.textContent(".contact-note");
    assert.match(told, /may have reached me/);
    await page.fill("[name=message]", "Another line");
    assert.equal(await page.textContent(".contact-note"), told);
    assert.equal(letters.length, 1);
    await close();
  });
  test("a copy that fails says so on a phone too", async () => {
    const { page, open, close } = await visit("/", { viewport: { width: 390, height: 844 } });
    await page.addInitScript(() => { Object.defineProperty(navigator, "clipboard", { value: { writeText: () => Promise.reject(new Error("no")) } }); });
    await open();
    assert.equal(await page.locator(".copy span").isVisible(), false);
    await page.click(".copy");
    assert.ok(await page.locator(".copy span").isVisible());
    assert.ok((await page.evaluate(() => document.documentElement.scrollWidth)) <= 390);
    await close();
  });
});

test("the 3D, the sound and the form keep to the content policy", { timeout: 60000 }, async () => {
  const { page, open, close } = await visit("/", { reducedMotion: "no-preference" });
  const broken = [];
  await page.addInitScript(() => { window.broken = []; document.addEventListener("securitypolicyviolation", (event) => window.broken.push(`${event.violatedDirective} ${event.blockedURI}`)); });
  page.on("console", (message) => { if (/Content Security Policy/i.test(message.text())) broken.push(message.text()); });
  await open();
  await page.waitForFunction(() => document.documentElement.dataset.stage, null, { timeout: 30000 });
  await page.mouse.click(5, 450); // the first click lets the sound begin
  for (const id of ["numbers", "ai", "skills", "poem", "projects", "experience", "contact"]) {
    await page.evaluate((one) => { const { offsetTop, offsetHeight } = document.getElementById(one); window.scrollTo({ top: offsetTop + (offsetHeight - innerHeight) * 0.4, behavior: "instant" }); }, id);
    await page.waitForTimeout(1800);
  }
  assert.ok(await page.evaluate(() => document.documentElement.dataset.stage));
  await page.fill("[name=from_name]", "Test");
  await page.fill("[name=reply_to]", "test@example.com");
  await page.fill("[name=message]", "Hello");
  await page.click(".contact-form [type=submit]");
  await page.waitForSelector(".contact-form[data-state=success]");
  assert.deepEqual([...broken, ...(await page.evaluate(() => window.broken))], []);
  await close();
});

test("the page never moves by itself; Play takes the visitor through it", { timeout: 60000 }, async () => {
  const { page, open, close } = await visit("/", { reducedMotion: "no-preference" });
  await open();
  await page.waitForSelector(".player", { timeout: 30000 });
  await page.waitForFunction(() => !document.documentElement.classList.contains("opening"), null, { timeout: 15000 });
  await page.waitForTimeout(6000);
  assert.equal(await page.evaluate(() => window.scrollY), 0);
  await page.click(".player button");
  await page.waitForFunction(() => window.scrollY > 100, null, { timeout: 15000 });
  await close();
});

for (const viewport of [{ width: 1280, height: 800 }, { width: 390, height: 844 }]) {
  test(`${viewport.width} wide: a visitor who hurries through never meets a dark screen between two scenes`, { timeout: 90000 }, async () => {
    const { page, open, close } = await visit("/", { reducedMotion: "no-preference", viewport });
    await open();
    await page.waitForSelector(".player", { timeout: 30000 });
    await page.waitForFunction(() => !document.documentElement.classList.contains("opening") && !document.documentElement.dataset.doors);
    const dark = await page.evaluate(async () => {
      const canvas = document.querySelector("canvas.stage");
      const found = new Set();
      const scroll = (end, ms, name) => new Promise((done) => {
        const [start, begun] = [scrollY, performance.now()];
        const step = (now) => {
          const share = Math.max(0, Math.min((now - begun) / ms, 1));
          scrollTo({ top: start + (end - start) * share, behavior: "instant" });
          if (canvas.style.opacity === "0") found.add(name);
          if (share < 1) requestAnimationFrame(step);
          else done();
        };
        requestAnimationFrame(step);
      });
      for (const scene of document.querySelectorAll("[data-place]")) {
        await scroll(scene.offsetTop, 1200, `into ${scene.dataset.place}`);
        await scroll(scene.offsetTop + scene.offsetHeight - innerHeight, 2000, scene.dataset.place);
      }
      return [...found];
    });
    assert.deepEqual(dark, []);
    await close();
  });
}

test("a browser without 3D gets the article from the start: nothing jumps, and the doors are not fetched", { timeout: 60000 }, async () => {
  const flat = await chromium.launch({ channel: process.env.CV_BROWSER ?? "chrome", args: ["--disable-gpu", "--disable-3d-apis"] });
  try {
    for (const { home } of LANGS) {
      const page = await flat.newPage({ viewport: { width: 412, height: 823 } });
      const doors = [];
      page.on("request", (request) => { if (/\/art\/doors/.test(request.url())) doors.push(request.url()); });
      await page.addInitScript(() => {
        window.jumped = 0;
        new PerformanceObserver((list) => { for (const entry of list.getEntries()) window.jumped += entry.value; }).observe({ type: "layout-shift", buffered: true });
      });
      await page.goto(`${SITE}${home}`, { waitUntil: "load" });
      // longer than the page waits before it asks for the 3D
      await page.waitForTimeout(2500);
      assert.equal(await page.evaluate(() => document.documentElement.classList.contains("motion")), false);
      const jumped = await page.evaluate(() => window.jumped);
      assert.ok(jumped < 0.1, `${home} moved by ${jumped}`);
      assert.deepEqual(doors, []);
      // someone who scrolls before the page has given up on the 3D stays where they are
      await page.reload({ waitUntil: "commit" });
      await page.waitForFunction(() => document.body?.scrollHeight > 3000);
      const from = await page.evaluate(() => { window.scrollTo({ top: 1500, behavior: "instant" }); return window.scrollY; });
      await page.waitForTimeout(2500);
      assert.equal(await page.evaluate(() => window.scrollY), from);
      await page.close();
    }
  } finally {
    await flat.close();
  }
});
