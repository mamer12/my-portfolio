/** A plucked string, worked out sample by sample (Karplus and Strong's method). Pure, so it can be tested. */

/** Steps of three Iraqi scales, in cents above the root. Some fall between the keys of a piano. */
export const MAQAM = {
  rast: [0, 200, 350, 500, 700, 900, 1050, 1200],
  bayati: [0, 150, 300, 500, 700, 800, 1000, 1200],
  hijaz: [0, 100, 400, 500, 700, 800, 1000, 1200],
} as const;
export type Maqam = keyof typeof MAQAM;

const ROOT = 146.83; // D3

/** Degrees go below 0 and above 7 into the neighbouring octaves. */
export function pitch(maqam: Maqam, degree: number): number {
  const octave = Math.floor(degree / 7);
  return ROOT * 2 ** (octave + MAQAM[maqam][degree - octave * 7] / 1200);
}

/** `random` returns 0 to 1. The peak is always 1 or less. */
export function pluck(frequency: number, seconds: number, rate: number, random: () => number = Math.random): Float32Array<ArrayBuffer> {
  const out = new Float32Array(Math.floor(seconds * rate));
  const period = rate / frequency - 0.5; // the averaging filter below adds half a sample
  const whole = Math.floor(period);
  const part = period - whole;
  const line = new Float32Array(whole + 2);
  // the noise of the pick, softened, and thinned as if struck near the bridge
  let soft = 0;
  for (let i = 0; i < line.length; i++) {
    soft += (random() * 2 - 1 - soft) * 0.45;
    line[i] = soft;
  }
  const bridge = Math.floor(line.length * 0.18);
  const start = line.map((value, i) => value - line[(i + bridge) % line.length] * 0.6);
  const keep = 0.996 ** (220 / frequency);
  let top = 1e-6;
  let previous = 0;
  for (let i = 0; i < out.length; i++) {
    const at = (back: number): number => (i - back >= 0 ? out[i - back] : 0);
    const fed = i < start.length ? start[i] : 0;
    const delayed = at(whole) * (1 - part) + at(whole + 1) * part;
    out[i] = fed + keep * 0.5 * (delayed + previous);
    previous = delayed;
    top = Math.max(top, Math.abs(out[i]));
  }
  const fade = Math.min(out.length, Math.floor(rate * 0.08));
  return out.map((value, i) => (value / top) * Math.min(1, (out.length - i) / fade));
}
