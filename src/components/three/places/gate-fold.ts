import * as THREE from "three";
import { clamp01 } from "@/lib/frame";
import type { View } from "../kit";

/** At the end the whole career is seen at once: along the wall, or folded into rows on a narrow screen. */
export const PANEL = 6;
export const COUNT = 8;
export const BAND = (PANEL * 922) / 1536;
/** Room between two rows for the names. */
const GAP = 0.86;
export const ROW = BAND + GAP;
const TEXT = 0.44;
/** Screens narrower than this stack the panels two to a row. */
const NARROW = 0.95;
const PIXELS = 72;
const FARTHER = 0.09;

export interface Fold {
  readonly columns: number;
  /** 0 is the long frieze, 1 is every row in place. */
  readonly amount: number;
  /** How far a panel moves to its place in the rows. */
  shift(panel: number): readonly [number, number];
  shown(panel: number): number;
}

export function foldFor(view: View, amount: number): Fold {
  const columns = view.width / view.height < NARROW ? 2 : COUNT;
  const row = (panel: number) => Math.floor((COUNT - 1 - panel) / columns);
  return {
    columns,
    amount,
    shift: (panel) => (amount > 0 && row(panel) > 0 ? [row(panel) * columns * PANEL, row(panel) * ROW] : [0, 0]),
    shown: (panel) => (amount <= 0 ? 0 : row(panel) === 0 ? 1 : clamp01(amount * (COUNT - columns + 1) - panel)),
  };
}

/** The panel at this place on the wall, once the rows are there. */
export function panelAt(x: number, y: number, columns: number): number | null {
  const row = Math.floor((y + ROW - BAND / 2) / ROW);
  const column = Math.floor(x / PANEL) - (COUNT - columns);
  if (column < 0 || column >= columns || row < 0 || row >= COUNT / columns) return null;
  return COUNT - (row + 1) * columns + column;
}

export interface Names {
  readonly group: THREE.Group;
  update(fold: Fold): void;
}

/** The name of each piece of work, under its panel. */
export function makeNames(labels: readonly string[]): Names {
  const group = new THREE.Group();
  const family = getComputedStyle(document.body).fontFamily;
  const plates = labels.map((label) => {
    const canvas = document.createElement("canvas");
    canvas.width = PANEL * PIXELS * 1.5;
    canvas.height = GAP * PIXELS * 1.5;
    const pen = canvas.getContext("2d");
    if (pen) {
      pen.font = `600 ${TEXT * PIXELS * 1.5}px ${family}`;
      pen.textAlign = "center";
      pen.textBaseline = "middle";
      pen.fillStyle = "#fff6e2";
      pen.fillText(label, canvas.width / 2, canvas.height / 2);
    }
    const map = new THREE.CanvasTexture(canvas);
    map.colorSpace = THREE.SRGBColorSpace;
    map.anisotropy = 4;
    const material = new THREE.MeshBasicMaterial({ map, transparent: true, depthWrite: false, toneMapped: false });
    const plate = new THREE.Mesh(new THREE.PlaneGeometry(PANEL, GAP), material);
    plate.renderOrder = 3;
    group.add(plate);
    return { plate, material };
  });
  return {
    group,
    update(fold) {
      group.visible = fold.amount > 0;
      plates.forEach(({ plate, material }, i) => {
        const [x, y] = fold.shift(i);
        // along the wall, names further away are written larger
        const size = fold.columns === COUNT ? 1 + (COUNT - 1 - i) * FARTHER : 1;
        plate.scale.setScalar(size);
        plate.position.set((i + 0.5) * PANEL + x, y - BAND / 2 - (GAP * size) / 2, 0.06);
        material.opacity = clamp01(fold.amount * COUNT * 1.25 - i);
      });
    },
  };
}
