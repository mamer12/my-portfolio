import { clamp01 } from "./frame";

/** How the pictures of the career lie on the wall. Pure, so it can be tested without a browser. */

interface Screen {
  readonly width: number;
  readonly height: number;
}

/** At the end the whole career is seen at once: along the wall, or folded into rows on a narrow screen. */
export const PANEL = 6;
export const COUNT = 4;
export const BAND = (PANEL * 922) / 1536;
/** Room between two rows for the names. */
export const GAP = 0.86;
export const ROW = BAND + GAP;
/** Screens narrower than this stack the panels two to a row. */
const NARROW = 0.95;

export interface Fold {
  readonly columns: number;
  /** 0 is the long frieze, 1 is every row in place. */
  readonly amount: number;
  /** How far a panel moves to its place in the rows. */
  shift(panel: number): readonly [number, number];
  shown(panel: number): number;
}

export function foldFor(view: Screen, amount: number): Fold {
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
