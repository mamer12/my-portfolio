// Photographs the 3D scenes for the pictures used without 3D, and for the share image.
// Usage: npm run dev, then npm run stills (or: npm run stills -- doors, npm run stills -- scenes evening)
import { chromium } from "playwright";
import sharp from "sharp";

const url = process.env.SITE_URL ?? "http://localhost:3111";
const WORDS = ".nav, .player, .scene-grid, .scene-where, .gate-loader, nextjs-portal { display: none !important; } .stage-shade { display: none !important; }";
/** The words keep their room, so the page is as long as a visitor finds it. */
const UNSEEN = ".nav, .player, .gate-loader, nextjs-portal, .stage-shade { display: none !important; } .scene-grid, .scene-where { visibility: hidden !important; } .scene-grid *, .scene-where * { visibility: hidden !important; }";
/** How far through each scene to stop, and the part of the frame to keep. */
const STILLS = {
  gate: [0.5, { left: 120, top: 420, width: 1700, height: 780 }],
  archive: [0.02, { left: 560, top: 150, width: 1360, height: 950 }],
  wisdom: [0, { left: 560, top: 130, width: 1360, height: 950 }],
  stone: [0.5, { left: 560, top: 130, width: 1360, height: 950 }],
  verse: [0.7, { left: 300, top: 80, width: 1620, height: 1060 }],
  street: [0.5, { left: 560, top: 130, width: 1360, height: 950 }],
  voyage: [0, { left: 560, top: 130, width: 1360, height: 950 }],
  evening: [0, { left: 0, top: 130, width: 1360, height: 950 }],
};

const browser = await chromium.launch({ channel: process.env.CV_BROWSER ?? "chrome", args: ["--enable-gpu", "--use-angle=gl", "--ignore-gpu-blocklist"] });

async function open(viewport, css) {
  const page = await browser.newPage({ viewport });
  // a wheel turn opens the doors at once and stops the tour
  await page.goto(url, { waitUntil: "load" });
  await page.addStyleTag({ content: css });
  return page;
}

async function showing(page, place, at) {
  await page.waitForFunction(() => document.documentElement.dataset.stage && !document.documentElement.classList.contains("opening"), null, { timeout: 30000 });
  await page.evaluate(
    ([id, t]) => {
      const { offsetTop, offsetHeight } = document.querySelector(`[data-place="${id}"]`);
      window.scrollTo({ top: offsetTop + (offsetHeight - window.innerHeight) * t, behavior: "instant" });
    },
    [place, at],
  );
  await page.waitForFunction((id) => document.querySelector(".stage")?.dataset.showing === id, place);
  await page.waitForTimeout(4000);
}

async function still([place, [at, area]]) {
  const page = await open({ width: 1920, height: 1200 }, WORDS);
  await showing(page, place, at);
  const picture = await sharp(await page.screenshot()).extract(area).toBuffer();
  await Promise.all([["", 1600], ["-s", 1000]].map(([size, width]) => sharp(picture).resize(width).webp({ quality: 76 }).toFile(`public/art/still-${place}${size}.webp`)));
  await page.close();
}

/** A scene as it stands when the visitor arrives, for those who get there before it is ready. */
async function arrival(place, name, viewport, width) {
  const page = await open(viewport, UNSEEN);
  await showing(page, place, 0);
  await sharp(await page.screenshot()).resize(width).webp({ quality: 74 }).toFile(`public/art/scene-${place}${name}.webp`);
  await page.close();
}

async function share() {
  const page = await open({ width: 1200, height: 630 }, ".nav, .player, .scene-where, .beat-links, .gate-loader, nextjs-portal { display: none !important; }");
  await showing(page, "gate", 0);
  await sharp(await page.screenshot()).jpeg({ quality: 86 }).toFile("public/og-image.jpg");
  await page.close();
}

/**
 * The doors as they stand before they open, for the first paint. Both pictures are wider than the screens they
 * are for, so the page always scales them by height, as the camera does, and the swap to 3D cannot be seen.
 */
async function doors(name, viewport) {
  const page = await browser.newPage({ viewport });
  await page.goto(url, { waitUntil: "domcontentloaded" });
  await page.addStyleTag({ content: ".gate-loader, nextjs-portal { display: none !important; }" });
  await page.waitForFunction(() => document.documentElement.dataset.doors === "live", null, { timeout: 30000 });
  await sharp(await page.screenshot()).webp({ quality: 78 }).toFile(`public/art/${name}.webp`);
  await page.close();
}

const arrivals = Object.keys(STILLS).filter((place) => !process.argv[3] || process.argv[3] === place).flatMap((place) => [[place, "", { width: 1600, height: 1000 }, 1600], [place, "-tall", { width: 430, height: 932 }, 860]]);
const frontDoors = () => Promise.all([doors("doors", { width: 2520, height: 1050 }), doors("doors-tall", { width: 1100, height: 1100 })]);
const only = process.argv[2];
const places = only ? [] : Object.entries(STILLS);
if (only !== "scenes") await frontDoors();
if (places.length > 0) await share();
for (let i = 0; i < places.length; i += 3) await Promise.all(places.slice(i, i + 3).map(still));
if (only !== "doors") for (let i = 0; i < arrivals.length; i += 4) await Promise.all(arrivals.slice(i, i + 4).map((one) => arrival(...one)));
await browser.close();
