/** One wind for a whole scene: a slow gust that travels along the shore, with a lighter flutter on top. About -0.4 to 1. */
export const wind = (time: number, x: number): number =>
  0.3 + 0.45 * Math.sin(time * 0.62 - x * 0.22) + 0.2 * Math.sin(time * 1.37 - x * 0.5 + 1.3) + 0.08 * Math.sin(time * 3.1 - x * 1.7);
