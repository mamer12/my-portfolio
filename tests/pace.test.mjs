import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { test } from "node:test";
import ts from "typescript";

const source = await readFile(new URL("../src/lib/pace.ts", import.meta.url), "utf8");
const { outputText } = ts.transpileModule(source, { compilerOptions: { module: "ESNext", target: "ES2022" } });
const { restAfter, paceOf, awayFrom, byNeed, shutFor, isLate } = await import(`data:text/javascript,${encodeURIComponent(outputText)}`);

const H = 900;
const page = [0, 5000, 9000, 14000].map((top) => ({ top, tall: 3000 }));

test("a scene on screen is prepared without rests", () => assert.equal(restAfter({ still: 0, until: 0, cost: 200 }), 0));
test("work rests longer while the page moves, and longest when there is time to wait for a pause", () => {
  const [resting, near, far] = [[900, 50], [0, 1], [0, 50]].map(([still, until]) => restAfter({ still, until, cost: 16 }));
  assert.ok(resting < near && near < far);
});
test("a visitor who reaches the next scene in ten seconds does not find it unprepared", () => {
  const pieces = 60;
  assert.ok((pieces * (restAfter({ still: 0, until: 10, cost: 16 }) + 50)) / 1000 < 10);
});
test("a piece of work that was felt is followed by a longer rest, within reason", () => {
  assert.ok(restAfter({ still: 0, until: 50, cost: 120 }) > restAfter({ still: 0, until: 50, cost: 16 }));
  assert.equal(restAfter({ still: 0, until: 50, cost: 1e6 }), restAfter({ still: 0, until: 50, cost: 300 }));
});
test("distance is measured in screens, and is 0 while any of the scene is visible", () => {
  assert.equal(awayFrom(page[1], 5000 - H + 1, H), 0);
  assert.equal(awayFrom(page[1], 5000 - 3 * H, H), 2);
  assert.equal(awayFrom(page[1], 8000 + H, H), 1);
});
test("from the top, scenes are prepared in order", () => assert.deepEqual(byNeed(page, 0, H), [0, 1, 2, 3]));
test("after a jump, the scene on screen comes first, then what follows, then what was passed", () => {
  assert.deepEqual(byNeed(page, 9500, H), [2, 3, 1, 0]);
  assert.deepEqual(byNeed(page, 16000, H), [3, 2, 1, 0]);
});
test("between two scenes, the nearer one comes first", () => assert.deepEqual(byNeed([{ top: 0, tall: 3000 }, { top: 3300, tall: 3000 }], 2760, H).slice(0, 2), [1, 0]));
test("below the last scene, the last one still comes first", () => assert.equal(byNeed(page, 20000, H)[0], 3));
test("the doors stay shut until they were seen and the name was read, and no longer", () => {
  assert.equal(shutFor(1000, 900, 500, 1300), 400);
  assert.equal(shutFor(1000, 200, 500, 1300), 300);
  assert.equal(shutFor(4000, 900, 500, 1300), 0);
});
test("a crossing that began without its scene stays plain until it is over", () => {
  assert.equal(isLate(false, 0.4, false, false), true);
  assert.equal(isLate(true, 0.6, true, false), true);
  assert.equal(isLate(true, 1, true, false), false);
  assert.equal(isLate(false, 0.4, true, false), false);
});
test("a scene that comes before the seal is in the picture is still in time", () => {
  assert.equal(isLate(true, 0.05, true, true), false);
  assert.equal(isLate(true, 0.05, false, true), true);
});
test("a few turns of the wheel are not a journey, steady scrolling is", () => {
  const scroll = (seconds, speed, from = 0) => Array.from({ length: seconds * 60 }).reduce((pace) => paceOf(pace, speed / 60, 1 / 60), from);
  assert.ok(scroll(0.3, 1700) < 500);
  assert.ok(scroll(5, 1700) > 1600);
  assert.ok(scroll(5, 0, 1700) < 50);
  assert.equal(paceOf(300, 90, 0), 300);
});
