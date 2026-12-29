// Prints the résumé pages to their PDFs, one for each language. Usage: npm run dev, then npm run cv (or: npm run cv -- ar)
import { chromium } from "playwright";

const site = process.env.SITE_URL ?? "http://localhost:3111";
const FILES = {
  en: ["/cv", "Mustafa-Al-Mosuli-CV.pdf"],
  ar: ["/ar/cv", "Mustafa-Al-Mosuli-CV-ar.pdf"],
};

const wanted = process.argv.slice(2);
const browser = await chromium.launch({ channel: process.env.CV_BROWSER ?? "chrome" });

async function print([address, file]) {
  const page = await browser.newPage();
  const answer = await page.goto(`${site}${address}`, { waitUntil: "load" });
  if (!answer?.ok()) throw new Error(`${address} answered ${answer?.status()}`);
  await page.addStyleTag({ content: ".nav, .footer, .skip, nextjs-portal { display: none !important; }" });
  await page.evaluate(() => document.fonts.ready);
  await page.pdf({ path: `public/assets/files/${file}`, preferCSSPageSize: true, tagged: true });
  await page.close();
}

const chosen = Object.entries(FILES).filter(([lang]) => wanted.length === 0 || wanted.includes(lang));
for (const [, file] of chosen) await print(file);
await browser.close();
