// The wall at the end of the career: every picture on it leads to its own passage, on wide screens and on phones.
import assert from "node:assert/strict";
import { test } from "node:test";
import { load } from "./load.mjs";

const { BAND, COUNT, PANEL, ROW, foldFor, panelAt } = await load("lib/fold");
const WIDE = { width: 1440, height: 900 };
const PHONE = { width: 390, height: 844 };

for (const [name, view, columns] of [["wide", WIDE, COUNT], ["phone", PHONE, 2]]) {
  test(`${name}: a tap in the middle of each panel finds that panel`, () => {
    const fold = foldFor(view, 1);
    assert.equal(fold.columns, columns);
    for (let panel = 0; panel < COUNT; panel++) {
      const [x, y] = fold.shift(panel);
      assert.equal(panelAt((panel + 0.5) * PANEL + x, y, columns), panel);
      assert.equal(fold.shown(panel), 1);
    }
  });
}

test("a tap beside the wall finds nothing", () => {
  assert.equal(panelAt(-1, 0, COUNT), null);
  assert.equal(panelAt(COUNT * PANEL + 1, 0, COUNT), null);
  assert.equal(panelAt(COUNT * PANEL - 1, ROW * 2 + BAND, 2), null);
});
