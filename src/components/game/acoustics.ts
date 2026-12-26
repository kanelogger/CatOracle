import type { Cue } from "./foley";

type Space = "porch" | "wood" | "stone" | "stars";
type Room = {
  lowCut: number;
  highCut: number;
  // Delays in milliseconds, then left and right gains, relative to the direct sound.
  reflections: readonly [number, number, number][];
};

const rooms: Record<Space, Room> = {
  porch: {
    lowCut: 95,
    highCut: 3150,
    reflections: [
      [12.3, 0.16, 0.05],
      [23.6, 0.045, 0.145],
      [39.1, 0.075, 0.035],
      [55.8, 0.017, 0.06],
    ],
  },
  wood: {
    lowCut: 160,
    highCut: 2320,
    reflections: [
      [5.7, 0.17, 0.07],
      [10.4, 0.054, 0.155],
      [17.9, 0.083, 0.032],
      [26.1, 0.04, 0.055],
    ],
  },
  stone: {
    lowCut: 210,
    highCut: 7350,
    reflections: [
      [3.6, 0.07, 0.185],
      [8.9, 0.17, 0.038],
      [15.2, 0.04, 0.1],
      [22.7, 0.056, 0.028],
    ],
  },
  stars: {
    lowCut: 270,
    highCut: 4520,
    reflections: [
      [15.8, 0.14, 0.032],
      [26.7, 0.042, 0.13],
      [38.1, 0.075, 0.04],
      [52.4, 0.021, 0.071],
      [76.6, 0.043, 0.017],
    ],
  },
};

export function spaceFor(cue: Cue): Space {
  switch (cue) {
    case "gate":
    case "knock":
      return "porch";
    case "coin":
    case "throw":
    case "resonance":
      return "stone";
    case "shuffle":
    case "slide":
    case "flip":
    case "reveal":
    case "ripple":
      return "stars";
    default:
      return "wood";
  }
}

// The dry sample is duplicated at -3 dB per channel. Compensate for the
// centre image being folded into one speaker as a stereo panner moves.
// This preserves the previous mono panning law for the first arrival.
export function directGain(pan: number) {
  return 1 / Math.sqrt(1 + Math.sin((Math.abs(pan) * Math.PI) / 2));
}

// Lift softer primary hits a little above the score. A strong strike gains
// less than 0.5 dB and the quieter rebounds retain their original level.
export function coinAttackGain(power: number, rebound: boolean) {
  const base = 0.06 + 0.94 * power;
  return rebound ? base : base * (1.055 + 0.16 * (1 - power));
}

/** A damped sinusoid obeys a second-order recurrence. Compute each mode's
 * coefficients once instead of evaluating sin and exp on the click thread
 * for every sample of every mode (the gate has 19 overlapping impacts). */
export function addImpact(
  samples: Float32Array, rate: number, start: number, amplitude: number,
  frequencies: number[], decay: number, grit: number, noise: () => number,
) {
  const end = Math.min(samples.length, start + Math.ceil(rate * decay * 7));
  const attackStep = Math.exp(-4200 / rate);
  const noiseStep = Math.exp(-1 / (rate * 0.004));
  let attack = 1, release = amplitude * grit * 3.4, previous = 0;
  for (let j = start; j < end; j++) {
    previous = previous * 0.31 + noise() * 0.69;
    samples[j] += previous * release * (1 - attack);
    attack *= attackStep;
    release *= noiseStep;
  }
  for (let i = 0; i < frequencies.length; i++) {
    const angle = (2 * Math.PI * frequencies[i]) / rate;
    const radius = Math.exp(-(1 + i * 0.23) / (rate * decay));
    const a = 2 * radius * Math.cos(angle), b = radius * radius;
    let last = 0, value = radius * Math.sin(angle) * amplitude * (1 - grit * 0.47) / (1 + i * 0.47);
    attack = attackStep;
    for (let j = start + 1; j < end; j++) {
      samples[j] += value * (1 - attack);
      const next = a * value - b * last;
      last = value;
      value = next;
      attack *= attackStep;
    }
  }
}

/** A short train of filtered internal reflections in the bamboo tube.
 * A loose stick on the table has no cavity, just a rounded attack. */
export function bambooResponse(samples: Float32Array, rate: number, inTube: boolean) {
  const delay = Math.round(rate * 0.0027);
  const mix = 1 - Math.exp(-2 * Math.PI * (inTube ? 2360 : 3190) / rate);
  let low = 0;
  for (let i = 0; i < samples.length; i++) {
    const reflected = inTube && i >= delay ? 0.59 * samples[i - delay] : 0;
    low += (samples[i] + reflected - low) * mix;
    samples[i] = low;
  }
}

/** Bake a short, feed-forward room response once per cached cue. Nothing
 * is delayed on the direct path and there are no live echo nodes to drain
 * when the original source is stopped. The caller supplies scratch mono. */
export function spatialClip(ctx: BaseAudioContext, cue: Cue, mono: Float32Array, rate: number) {
  const { lowCut, highCut, reflections } = rooms[spaceFor(cue)];
  const frames = (ms: number) => Math.round((rate * ms) / 1000);
  const n = mono.length;
  const output = ctx.createBuffer(2, n + frames(reflections.at(-1)![0]), rate);
  const left = output.getChannelData(0);
  const right = output.getChannelData(1);
  const low = 1 - Math.exp((-2 * Math.PI * lowCut) / rate);
  const high = 1 - Math.exp((-2 * Math.PI * highCut) / rate);
  let bass = 0,
    treble = 0;
  for (let i = 0; i < n; i++) {
    const sample = mono[i];
    left[i] = right[i] = Math.SQRT1_2 * sample;
    treble += high * (sample - treble);
    bass += low * (treble - bass);
    mono[i] = Math.SQRT1_2 * (treble - bass);
  }
  for (const [ms, l, r] of reflections) {
    const delay = frames(ms);
    for (let i = 0; i < n; i++) {
      left[i + delay] += mono[i] * l;
      right[i + delay] += mono[i] * r;
    }
  }
  return output;
}
