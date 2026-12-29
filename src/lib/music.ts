import { pitch, pluck, type Maqam } from "./oud";

/**
 * Background sound, made in the browser: an oud, a frame drum, a low drone, wind and water.
 * Nothing is downloaded. Each era has its own scale, pace and weather.
 */
type Note = readonly [degree: number, beats: number];
interface Mood {
  readonly maqam: Maqam;
  /** Seconds for one beat. */
  readonly pace: number;
  readonly drum: number;
  readonly water: number;
  readonly phrases: readonly (readonly Note[])[];
}

const CALM: Mood["phrases"] = [
  [[0, 1], [2, 0.5], [3, 0.5], [4, 2], [3, 0.5], [2, 0.5], [1, 1], [0, 3]],
  [[4, 1.5], [5, 0.5], [4, 0.5], [3, 0.5], [2, 1], [3, 1], [1, 0.5], [2, 0.5], [0, 3]],
  [[-3, 1], [0, 1], [1, 0.5], [2, 0.5], [1, 1], [0, 1], [-1, 1], [0, 3]],
  [[7, 1.5], [6, 0.5], [5, 0.5], [4, 1.5], [5, 0.5], [4, 0.5], [3, 1], [2, 0.5], [3, 0.5], [4, 3]],
];
const RIDE: Mood["phrases"] = [
  [[0, 0.5], [0, 0.5], [2, 0.5], [3, 0.5], [4, 1], [3, 0.5], [2, 0.5], [1, 1], [0, 2]],
  [[4, 0.5], [4, 0.5], [5, 0.5], [4, 0.5], [3, 0.5], [2, 0.5], [3, 1], [1, 0.5], [2, 0.5], [0, 2]],
  [[7, 0.5], [6, 0.5], [5, 0.5], [4, 1], [5, 0.5], [6, 0.5], [4, 1], [3, 0.5], [2, 0.5], [0, 2]],
];
const MOODS: Readonly<Record<string, Mood>> = {
  gate: { maqam: "rast", pace: 0.62, drum: 0.5, water: 0.15, phrases: CALM },
  archive: { maqam: "hijaz", pace: 0.72, drum: 0.2, water: 0.5, phrases: CALM },
  wisdom: { maqam: "bayati", pace: 0.66, drum: 0.25, water: 0.15, phrases: CALM },
  stone: { maqam: "bayati", pace: 0.78, drum: 0.45, water: 0.1, phrases: CALM },
  verse: { maqam: "hijaz", pace: 0.46, drum: 0.9, water: 0.05, phrases: RIDE },
  street: { maqam: "rast", pace: 0.5, drum: 0.7, water: 0.05, phrases: RIDE },
  voyage: { maqam: "bayati", pace: 0.7, drum: 0.3, water: 1, phrases: CALM },
  evening: { maqam: "bayati", pace: 0.8, drum: 0.1, water: 0.9, phrases: CALM },
};
const VOLUME = 0.5;
const FADE = 0.6;
const RING = 2.6;

const noise = (context: BaseAudioContext, seconds: number, shape: (t: number) => number, channels = 1): AudioBuffer => {
  const buffer = context.createBuffer(channels, Math.floor(seconds * context.sampleRate), context.sampleRate);
  for (let c = 0; c < channels; c++) {
    const data = buffer.getChannelData(c);
    for (let i = 0; i < data.length; i++) data[i] = (Math.random() * 2 - 1) * shape(i / data.length);
  }
  return buffer;
};

export class Music {
  private readonly context = new AudioContext();
  private readonly out: GainNode;
  private readonly hall: ConvolverNode;
  private readonly river: GainNode;
  private readonly hiss: AudioBuffer;
  private readonly notes = new Map<number, AudioBuffer>();
  private timer = 0;
  private turn = 0;
  private wanted = true;

  constructor(private readonly onChange: (sounding: boolean) => void) {
    const { context } = this;
    this.out = new GainNode(context, { gain: 0 });
    this.out.connect(new DynamicsCompressorNode(context, { threshold: -16, ratio: 5 })).connect(context.destination);
    this.hall = new ConvolverNode(context, { buffer: noise(context, 2.4, (t) => (1 - t) ** 3.2, 2) });
    this.hall.connect(new GainNode(context, { gain: 0.5 })).connect(this.out);
    this.hiss = noise(context, 4, () => 1);
    this.river = new GainNode(context, { gain: 0.02 });
    const flow = new AudioBufferSourceNode(context, { buffer: this.hiss, loop: true });
    const swell = new OscillatorNode(context, { frequency: 0.13 });
    const bend = new BiquadFilterNode(context, { type: "bandpass", frequency: 480, Q: 0.5 });
    swell.connect(new GainNode(context, { gain: 170 })).connect(bend.frequency);
    flow.connect(bend).connect(this.river).connect(this.out);
    const hum = new GainNode(context, { gain: 0.035 });
    const drones = [73.42, 73.7, 110].map((frequency) => new OscillatorNode(context, { type: "triangle", frequency }));
    drones.forEach((drone) => drone.connect(hum));
    hum.connect(new BiquadFilterNode(context, { type: "lowpass", frequency: 260 })).connect(this.out);
    [flow, swell, ...drones].forEach((source) => source.start());
    context.addEventListener("statechange", this.changed);
    document.addEventListener("visibilitychange", this.settle);
  }

  get sounding(): boolean {
    return this.wanted && this.context.state === "running";
  }

  /** Browsers allow this only after the visitor has clicked, tapped or pressed a key. */
  play(): void {
    this.wanted = true;
    this.settle();
  }

  mute(): void {
    this.wanted = false;
    this.settle();
  }

  close(): void {
    window.clearTimeout(this.timer);
    this.context.removeEventListener("statechange", this.changed);
    document.removeEventListener("visibilitychange", this.settle);
    this.context.close().catch(() => undefined); // it was closed already
  }

  private readonly changed = (): void => {
    if (this.sounding && this.timer === 0) this.phrase();
    this.onChange(this.sounding);
  };

  private readonly settle = (): void => {
    const on = this.wanted && !document.hidden;
    const now = this.context.currentTime;
    this.out.gain.cancelScheduledValues(now);
    this.out.gain.setTargetAtTime(on ? VOLUME : 0, now, on ? FADE : 0.08);
    // a refusal is normal before the first click; the next click asks again
    (on ? this.context.resume() : this.context.suspend()).then(this.changed, this.changed);
  };

  private note(frequency: number): AudioBuffer {
    const known = this.notes.get(frequency);
    if (known) return known;
    const { sampleRate } = this.context;
    const buffer = this.context.createBuffer(1, Math.floor(RING * sampleRate), sampleRate);
    buffer.copyToChannel(pluck(frequency, RING, sampleRate).subarray(0, buffer.length), 0);
    this.notes.set(frequency, buffer);
    return buffer;
  }

  private pluckAt(when: number, frequency: number, loud: number): void {
    const { context } = this;
    const gain = new GainNode(context, { gain: loud });
    gain.connect(this.out);
    gain.connect(this.hall);
    const warm = new BiquadFilterNode(context, { type: "lowpass", frequency: 2600 });
    warm.connect(gain);
    // the oud has pairs of strings, never tuned quite alike
    for (const cents of [-3, 4]) {
      const string = new AudioBufferSourceNode(context, { buffer: this.note(frequency), detune: cents });
      string.connect(warm);
      string.start(when + (cents > 0 ? 0.008 : 0));
    }
  }

  private drumAt(when: number, deep: boolean, loud: number): void {
    const { context } = this;
    const gain = new GainNode(context, { gain: 0 });
    gain.gain.setValueAtTime(loud, when);
    gain.gain.exponentialRampToValueAtTime(0.0001, when + (deep ? 0.5 : 0.12));
    gain.connect(this.out);
    gain.connect(this.hall);
    if (deep) {
      const skin = new OscillatorNode(context, { frequency: 96 });
      skin.frequency.setValueAtTime(96, when);
      skin.frequency.exponentialRampToValueAtTime(58, when + 0.18);
      skin.connect(gain);
      skin.start(when);
      skin.stop(when + 0.55);
      return;
    }
    const tap = new AudioBufferSourceNode(context, { buffer: this.hiss });
    tap.connect(new BiquadFilterNode(context, { type: "bandpass", frequency: 1900, Q: 0.9 })).connect(gain);
    tap.start(when, Math.random() * 3, 0.13);
  }

  /** Plays one phrase in the mood of the scene on screen, breathes, then plans the next. */
  private phrase(): void {
    const mood = MOODS[document.documentElement.dataset.era ?? "gate"] ?? MOODS.gate;
    const { maqam, pace, drum, water, phrases } = mood;
    const start = this.context.currentTime + 0.08;
    this.river.gain.setTargetAtTime(0.012 + water * 0.055, start, 2);
    let beat = 0;
    phrases[this.turn % phrases.length].forEach(([degree, beats], i) => {
      const when = start + beat * pace + Math.random() * 0.012;
      this.pluckAt(when, pitch(maqam, degree), (i === 0 ? 0.3 : 0.22) + Math.random() * 0.05);
      if (beats >= 2) this.pluckAt(when + pace, pitch(maqam, degree - 7), 0.15);
      beat += beats;
    });
    const rest = 2;
    // maqsum, the common street rhythm: dum tak - tak dum - tak
    for (let bar = 0; bar < beat + rest - 1; bar += 4) {
      for (const [at, deep] of [[0, true], [0.5, false], [1.5, false], [2, true], [3, false]] as const) this.drumAt(start + (bar + at) * pace, deep, drum * (deep ? 0.26 : 0.07));
    }
    this.turn += 1;
    this.timer = window.setTimeout(() => {
      this.timer = 0;
      if (this.sounding) this.phrase();
    }, (beat + rest) * pace * 1000);
  }
}
