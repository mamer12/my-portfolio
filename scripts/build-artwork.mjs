// Draws the relief artwork for the 3D scenes into public/art. Usage: npm run art [name ...]
import { createServer } from "node:http";
import { readFile, writeFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import { chromium } from "playwright";
import sharp from "sharp";

const FOLDER = fileURLToPath(new URL("./artwork/", import.meta.url));
const OUT = fileURLToPath(new URL("../public/art/", import.meta.url));
const TYPES = { html: "text/html", js: "text/javascript" };
const FILES = new Set(["index.html", "frieze.js", "pieces.js", "figures.js", "props.js", "places.js"]);

const panel = (name, signs) => ({ id: `gate-${name}`, kind: "panel", name, signs, size: [1536, 922, 2048, 1230], glaze: [1536, 922] });
// The number beside each panel and on each tablet is written in base 60.
const tablet = (id, signs, seed) => ({ id: `tablet-${id}`, kind: "tablet", signs, seed, size: [1000, 1240, 1000, 1240], soft: [2.2, 8, 18] });
const figure = (name, w, h) => ({ id: `figure-${name}`, kind: "figure", name, size: [w, h, Math.round(w * 0.75), Math.round(h * 0.75)], soft: [1.4, 9, 34] });
const VERSE = ["الخيلُ والليلُ والبيداءُ تعرفُني", "والسيفُ والرمحُ والقرطاسُ والقلمُ"];
const JOBS = [
  ...["mason", "scribe", "scholar", "carver", "youth", "traveller", "student"].map((name) => figure(name, 1024, 1080)),
  figure("rider", 2048, 1650),
  // the landmarks he sails past, and pieces of the street and the river bank
  ...["malwiya", "ctesiphon", "hatra", "mudhif"].map((name) => figure(name, 1000, 1000)),
  figure("street", 2048, 1960),
  figure("tigris", 2048, 1400),
  { id: "band", kind: "band", size: [384, 144, 768, 288], glaze: [768, 288], soft: [1.6, 6, 12] },
  panel("gate", ["𒁹", "𒌋", "𒁹"]),
  panel("rivers", ["𒈫", "𒌋", "𒈫", "𒌋"]),
  panel("wheels", ["𒑄", "𒁹", "𒑄"]),
  panel("balance", ["𒁹", "𒌋", "𒁹", "𒌋"]),
  panel("ziggurat", ["𒐏𒐋", "𒌋𒑂", "𒐏𒐋", "𒐏"]),
  panel("eye", ["𒁹", "𒁹", "𒁹"]),
  panel("star", ["𒑄", "𒐐", "𒑄"]),
  panel("palm", ["𒌋", "𒁹", "𒌋"]),
  tablet("users", ["𒌋𒑄", "𒌍𒁹", "𒐋", "𒐏"], 3), // 4,000,000 = 18, 31, 6, 40
  tablet("messages", ["𒈫", "𒐏𒐋", "𒐏"], 7), // 10,000 = 2, 46, 40
  tablet("latency", ["𒐐"], 11), // 50
  tablet("releases", ["𒌋"], 5), // 10
  { id: "mater", kind: "mater", size: [1400, 1400, 1400, 1400], soft: [1.2, 3, 6] },
  { id: "rete", kind: "rete", size: [1400, 1400, 1400, 1400], soft: [1.4, 6, 12] },
  { id: "girih", kind: "girih", size: [1024, 1024, 1024, 1024], soft: [1.4, 5, 10] },
  { id: "stele", kind: "stele", size: [1400, 2600, 1400, 2600], soft: [1.6, 4, 8], groups: [
    ["Python", "TypeScript", "Go", "Rust", "JavaScript"],
    ["FastAPI", "Node.js", "NestJS", "Microservices", "Events", "OAuth"],
    ["PostgreSQL", "Redis", "MongoDB", "MySQL", "Partitioning", "CDC"],
    ["Kafka", "RabbitMQ", "Docker", "AWS", "CI / CD", "Linux"],
    ["Claude Code", "Agent SDK", "MCP", "RAG", "pgvector", "Ollama"],
    ["BPMN", "ERP", "Lending", "Telecom", "Payments"],
  ] },
  { id: "verse", kind: "verse", size: [2000, 1100, 3600, 1980], quality: 88, soft: [2.6, 9, 20], lines: VERSE },
  { id: "verse-words", kind: "words", size: [1000, 550, 1000, 550], lines: VERSE },
];

const server = createServer(async (request, response) => {
  const name = request.url === "/" ? "index.html" : request.url.slice(1);
  if (!FILES.has(name)) return response.writeHead(404).end();
  response.writeHead(200, { "content-type": TYPES[name.split(".").pop()] }).end(await readFile(FOLDER + name));
});
await new Promise((done) => server.listen(0, "127.0.0.1", done));

const wanted = process.argv.slice(2);
const jobs = JOBS.filter(({ id }) => wanted.length === 0 || wanted.some((name) => id.includes(name)));
const browser = await chromium.launch({ channel: process.env.CV_BROWSER ?? "chrome" });
const bytes = (url) => Buffer.from(url.split(",")[1], "base64");
const save = (buffer, name, width, quality) =>
  sharp(buffer).resize({ width }).avif({ quality, chromaSubsampling: "4:4:4", effort: 4 }).toFile(`${OUT}${name}.avif`);

let planned = false;
async function work() {
  const page = await browser.newPage();
  page.on("pageerror", (error) => { console.error(String(error)); process.exitCode = 1; });
  await page.goto(`http://127.0.0.1:${server.address().port}/`);
  await page.waitForFunction("window.ready", null, { timeout: 15000 });
  const layout = await page.evaluate(() => window.layout());
  if (!planned && (wanted.length === 0 || wanted.some((name) => "figure-props".includes(name)))) {
    planned = true;
    jobs.push(figure("props", ...layout.size));
    await writeFile(new URL("../src/components/three/props.json", import.meta.url), `${JSON.stringify(layout)}\n`);
  }
  for (let job = jobs.shift(); job; job = jobs.shift()) {
    const { shape, glaze, paint, plain } = await page.evaluate((task) => window.bake(task), job);
    if (plain) {
      await sharp(bytes(plain)).webp({ lossless: true }).toFile(`${OUT}${job.id}.webp`); // numbers, not a picture
      continue;
    }
    const [, , width] = job.size;
    // "-s" is the half-size set for phones
    await Promise.all([
      ...(paint ? [sharp(bytes(paint)).webp({ quality: 82, alphaQuality: 90 }).toFile(`${OUT}${job.id}-paint.webp`)] : []),
      save(bytes(shape), job.id, width, job.quality ?? 72),
      save(bytes(shape), `${job.id}-s`, Math.round(width / 2), job.quality ?? 72),
      ...(glaze ? [save(bytes(glaze), `${job.id}-glaze`, job.glaze[0], 60), save(bytes(glaze), `${job.id}-glaze-s`, job.glaze[0] / 2, 60)] : []),
    ]);
  }
}
await Promise.all([work(), work()]);
await browser.close();
server.close();
