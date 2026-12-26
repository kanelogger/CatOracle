import type { CoinTimbre } from "./physical-motion";
import { bambooResponse, coinAttackGain, directGain, spatialClip } from "./acoustics";

// Short one-shot Foley. No voice, music, continuous bed or external samples.
// Shape the envelope in a reusable buffer and change force/position on each impact.
export type Cue =
  | "gate"
  | "knock"
  | "cloth"
  | "bamboo"
  | "stick"
  | "coin"
  | "throw"
  | "shuffle"
  | "slide"
  | "flip"
  | "ink"
  | "ripple"
  | "reveal"
  | "stamp"
  | "resonance";
const duration: Record<Cue, number> = {
  gate: 1.18,
  knock: 0.4,
  cloth: 0.5,
  bamboo: 0.235,
  stick: 0.42,
  coin: 0.48,
  throw: 0.23,
  shuffle: 0.81,
  slide: 0.22,
  flip: 0.35,
  ink: 0.18,
  ripple: 0.72,
  reveal: 1.1,
  stamp: 0.62,
  resonance: 0.83,
};
const loudness: Record<Cue, number> = {
  gate: 0.52,
  knock: 0.58,
  cloth: 0.18,
  bamboo: 0.29,
  stick: 0.48,
  coin: 0.55,
  throw: 0.155,
  shuffle: 0.49,
  slide: 0.31,
  flip: 0.57,
  ink: 0.19,
  ripple: 0.38,
  reveal: 0.36,
  stamp: 0.52,
  resonance: 0.35,
};
const clamp = (v: number, a: number, b: number) => Math.max(a, Math.min(v, b));
const tau = 2 * Math.PI;
// The packed mono reel contains separate original one-shots: a door knock,
// fabric, bamboo, bronze, cards, and water. No external requests or account.
let reel: AudioBuffer | undefined;
function makeClip(ctx: AudioContext, name: Cue, variant: number, contact?: CoinTimbre, browsing = false) {
  const rate = 32000;
  const data = new Float32Array(Math.ceil(duration[name] * rate));
  let k = 7389 + variant * 22091,
    peak = 0;
  const noise = () => (k = (Math.imul(k, 1664525) + 1013904223) >>> 0) / 2147483648 - 1;
  // Damped, inharmonic modes plus filtered contact noise. Each rebound has its own transient.
  function impact(at: number, amp: number, hz: number[], decay: number, grit: number) {
    const start = Math.floor(at * rate);
    const modes = hz.map((f) => tau * f * (1 + 0.027 * noise() + (variant - 1) * 0.022));
    let prev = 0;
    for (let j = 0; j + start < data.length && j < rate * decay * 7; j++) {
      const t = j / rate;
      let value = 0;
      for (let i = 0; i < modes.length; i++)
        value += (Math.sin(t * modes[i]) * Math.exp((-t * (1 + i * 0.23)) / decay)) / (1 + i * 0.47);
      prev = prev * 0.31 + noise() * 0.69;
      data[start + j] +=
        amp * (value * (1 - grit * 0.47) + prev * grit * 3.4 * Math.exp(-t / 0.004)) * (1 - Math.exp(-t * 4200));
    }
  }
  function friction(at: number, len: number, amp: number, cut: number, flutter: number) {
    const start = Math.floor(at * rate),
      frames = Math.floor(len * rate);
    let low = 0,
      mid = 0;
    for (let j = 0; j < frames && start + j < data.length; j++) {
      const x = j / frames;
      const n = noise();
      mid += (n - mid) * cut;
      low += (mid - low) * cut * 0.24;
      data[start + j] += amp * (mid - low) * Math.sin(Math.PI * x) ** 1.3 * (0.8 + 0.2 * Math.sin(x * flutter));
    }
  }
  function layer(start: number, len: number, at: number, gain: number, speed = 1) {
    if (!reel) return;
    const src = reel.getChannelData(0);
    const first = Math.round(at * rate);
    const n = Math.min(Math.round(len * rate), data.length - first);
    let scale = 0.001;
    for (let j = 0; j < n; j++)
      scale = Math.max(scale, Math.abs(src[Math.floor((start + (j * speed) / rate) * reel.sampleRate)] || 0));
    for (let j = 0; j < n; j++) {
      const position = (start + (j * speed) / rate) * reel.sampleRate;
      const index = Math.floor(position);
      const sample = src[index] ?? 0;
      const value = sample + ((src[index + 1] ?? sample) - sample) * (position - index);
      data[first + j] += value * (gain / scale) * Math.min(1, j / 65, (n - j) / 290);
    }
  }
  switch (name) {
    case "knock":
      impact(0, 0.83, [113, 178, 388, 599, 1476], 0.052, 0.65);
      layer(0.004, 0.4, 0, 0.83, 0.85);
      impact(0.066, 0.26, [415, 804, 1874, 3409], 0.058, 0.42);
      break;
    case "gate":
      layer(0.002, 1.1, 0, 1.2, 0.89);
      friction(0, 1.02, 0.57, 0.036, 29);
      for (let i = 0; i < 18; i++)
        impact(0.05 + i * 0.035 + i * i * 0.00083, 0.043, [142 + i * 3, 282 + i * 3, 499 + i * 5], 0.035, 0.8);
      impact(0.87, 0.29, [91, 159, 338, 692], 0.077, 0.51);
      break;
    case "bamboo": {
      // The bundle brushes the inner wall before loose slips catch up.
      // The contact count and spacing vary within each short gesture.
      friction(0, 0.183, 0.61, 0.27, 10);
      layer(4.5 + variant * 0.075, 0.086, 0.002, 0.92, 0.54);
      impact(0.003, 0.22, [272, 752, 1320], 0.031, 0.23);
      let at = 0.002;
      const count = 3 + variant % 3;
      for (let i = 0; i < count; i++) {
        impact(
          at,
          0.39 - 0.044 * i + 0.1 * noise(),
          [493 + 157 * noise(), 1024 + 299 * noise(), 2032, 3620],
          0.005 + Math.abs(noise()) * 0.009,
          0.72,
        );
        at += 0.006 + Math.abs(noise()) * 0.02;
      }
      friction(0.046, 0.157, 0.16, 0.34, 11);
      bambooResponse(data, rate, true);
      break;
    }
    case "stick":
      for (const [t, g] of [
        [0, 1],
        [0.082, 0.44],
        [0.137, 0.23],
        [0.182, 0.105],
      ])
        impact(t, g, [362, 858, 1914, 3328], 0.024, 0.65);
      friction(0.026, 0.298, 0.54, 0.2, 14);
      layer(4.225, 0.072, 0, 0.72, 0.58);
      impact(0.047, 0.08, [316, 697], 0.051, 0.06);
      bambooResponse(data, rate, false);
      break;
    case "coin": {
      // Each coin keeps its own recorded strike. Separate contacts come
      // from the simulation, including the very last scrape on the stone.
      // Start about 3 ms before each measured peak and stop before the
      // next recorded strike, so only a physical rebound adds another hit.
      const sample = [3.46, 3.704, 4.024][variant];
      const bronze = [
        [913, 1586, 2610, 4492, 7050],
        [1217, 2061, 3248, 5077, 8173],
        [1042, 1826, 3071, 4289, 6810],
      ][variant];
      if (contact?.rebound) {
        layer(sample, 0.032, 0, 1.05, 0.9);
        impact(0, 0.5, [482, 893, 2237, 4005], 0.007, 0.78);
        if (contact.rim) impact(0.001, 0.34, bronze.slice(1), 0.026, 0.21);
        else friction(0.003, 0.04, 0.36, 0.43, 7);
      } else if (contact?.rim) {
        // The edge rings with a light initial tap and a longer bronze tail.
        layer(sample, 0.045, 0, 2.1, 0.76);
        impact(0, 0.41, [278, 527, 904, 1512], 0.018, 0.79);
        impact(0.001, 0.4, bronze, 0.052, 0.21);
      } else {
        // Face down, most of the metal is damped by the stone almost at once.
        layer(sample, 0.043, 0, 1.39, 0.69);
        impact(0, 0.62, [239, 392, 651, 1331], 0.016, 0.74);
        impact(0.001, 0.28, bronze, 0.012, 0.42);
      }
      break;
    }
    case "throw":
      // A softer brush as the stack leaves the hand, then a brief rim tick.
      // Reserve the sustained metallic layer for actual ground contact.
      friction(
        0,
        [0.194, 0.157, 0.13][variant],
        [0.39, 0.134, 0.097][variant],
        [0.03, 0.066, 0.08][variant],
        7 + 3 * variant,
      );
      impact([0.056, 0.023, 0.041][variant], 0.06 + variant * 0.018, [381, 803, 1686], 0.011, 0.45);
      layer(
        [3.245, 3.644, 3.965][variant],
        0.077,
        0.068 - variant * 0.024,
        [0.12, 0.32, 0.26][variant],
        0.74 + variant * 0.09,
      );
      break;
    case "cloth":
      layer(1.304 + variant * 0.024, duration[name], 0, 0.8, 0.91);
      friction(0, duration[name], 0.28, 0.096, 11);
      break;
    case "shuffle":
      layer(4.43, 0.81, 0, 1.56, 1.75);
      for (let i = 0; i < 21; i++) {
        const start = i * 0.023 + noise() * 0.004 + 0.01;
        friction(start, 0.116, 0.13, 0.48, 9);
        impact(start, 0.14, [336, 649, 2146], 0.01, 1);
      }
      break;
    case "slide":
    case "flip":
      // A paper edge lifting, followed by a short brush on the velvet.
      // Keep the release distinct from the longer sweep of a full flip.
      layer([4.515, 4.812, 5.095][variant], 0.073, 0.004, 0.26, 0.77 + variant * 0.045);
      layer(2.33 + variant * 0.21, 0.146, 0.012, 0.19, 0.61 + variant * 0.03);
      friction(0.003, 0.152 + variant * 0.013, 0.33, 0.12, 8);
      friction(0.029, 0.092, 0.09, 0.23, 6);
      if (name === "slide") {
        // Soften the hiss from several consecutive cards and let the paper flex.
        if (!browsing) impact(0.031 + variant * 0.014, 0.085, [157, 329, 1589], 0.015, 0.82);
        let low = 0;
        for (let j = 0; j < data.length; j++) {
          low += (browsing ? 0.18 : 0.31) * (data[j] - low);
          data[j] = browsing ? low * Math.min(1, j / (rate * 0.044)) : low;
        }
      }
      if (name === "flip") {
        layer(6.09, 0.174, 0.138, 0.84);
        friction(0.142, 0.17, 0.22, 0.3, 15);
        impact(0.244, 0.33, [157, 329, 1589], 0.022, 0.85);
      }
      break;
    case "ink":
      friction(0.001, 0.134, 0.75, 0.42, 19);
      impact(0.009, 0.08, [540, 1180], 0.007, 0.96);
      break;
    case "stamp":
      layer(0.023, 0.48, 0.029, 0.79, 0.72);
      impact(0.025, 0.92, [116, 232, 446, 831], 0.061, 0.77);
      friction(0.2, 0.37, 0.25, 0.18, 14);
      break;
    case "resonance":
      layer(3.642, 0.27, 0, 0.39, 0.66);
      impact(0, 0.27, [372, 867, 1980, 2649], 0.119, 0.27);
      impact(0.056, 0.11, [206, 586, 1113], 0.158, 0.38);
      break;
    case "reveal":
    case "ripple":
      layer(6.36, duration[name] * 0.8, 0, 0.46, name === "ripple" ? 1.15 : 0.66);
      friction(0.02, duration[name] - 0.06, 0.27, 0.073, 10);
      for (let i = 0; i < (name === "reveal" ? 6 : 3); i++) {
        const start = Math.floor((i * 0.063 + 0.03 * noise() + 0.046) * rate);
        const base = 390 + Math.abs(noise()) * 660;
        for (let j = 0; j < rate * 0.31 && j + start < data.length; j++) {
          const t = j / rate;
          data[j + start] +=
            (0.051 * Math.sin(t * tau * (base + 980 * t)) * Math.exp(-t * 32) * (1 - Math.exp(-t * 210))) /
            (1 + i * 0.8);
        }
      }
      break;
  }
  for (const n of data) peak = Math.max(peak, Math.abs(n));
  for (let i = 0; i < data.length; i++)
    data[i] *= (0.44 / Math.max(peak, 0.001)) * Math.min(1, (data.length - 1 - i) / 380);
  return spatialClip(ctx, name, data, rate);
}
let context: AudioContext | undefined;
let bus: GainNode | undefined;
const clips = new Map<string, AudioBuffer>();
const live = new Set<AudioBufferSourceNode>();
const last = new Map<Cue, number>();
let sweep: { start: number; pan: AudioParam } | undefined;
const coinListeners = new Set<(power: number) => void>();

/** Only an audible, simulated contact should make room in the score.
 * Zero releases a pending dip when sounds are cancelled or switched off. */
export function listenForCoin(listener: (power: number) => void) {
  coinListeners.add(listener);
  return () => coinListeners.delete(listener);
}

export function quiet() {
  for (const notify of coinListeners) notify(0);
  cat?.pause();
  cat = null;
  activeCall = null;
  sweep = undefined;
  if (!context) return;
  const t = context.currentTime;
  for (const source of live) source.stop(t + 0.014);
  bus?.gain.setTargetAtTime(0, t, 0.003);
  live.clear();
  last.clear();
}
export function enableSound() {
  try {
    context ??= new AudioContext();
    if (!bus) {
      const owner = context;
      if (!reel)
        void fetch("/audio/pavilion/foley.wav")
          .then((r) => r.arrayBuffer())
          .then((b) => owner.decodeAudioData(b))
          .then((result) => {
            if (owner === context) {
              reel = result;
              clips.clear();
            }
          })
          .catch(() => {
            /* retain the locally synthesized layers */
          });
      bus = context.createGain();
      bus.gain.value = 0.86;
      const limit = context.createDynamicsCompressor();
      limit.threshold.value = -12;
      limit.ratio.value = 5;
      limit.attack.value = 0.002;
      limit.release.value = 0.09;
      bus.connect(limit);
      limit.connect(context.destination);
    }
    if (context.state !== "running") void context.resume().catch(() => {});
    foley("knock", 0.67, 0.12);
    return true;
  } catch {
    return false;
  }
}
export function releaseSound() {
  quiet();
  clips.clear();
  lastMeow = -Infinity;
  void context?.close().catch(() => {});
  bus = undefined;
  context = undefined;
}
export function foley(name: Cue, power = 0.72, pan = 0, motion?: CoinTimbre | "browse") {
  if (!context || !bus || document.hidden) return;
  const now = context.currentTime;
  const position = clamp(pan, -1, 1) * 0.78;
  const strength = clamp(power, 0, 1);
  const contact = typeof motion === "object" ? motion : undefined;
  const browsing = name === "slide" && motion === "browse";
  // Moving across several cards is one brush. Track the fingertip on the
  // existing sound, leaving the separate sound of picking a card immediate.
  if (browsing && sweep && now - sweep.start < 0.21) {
    sweep.pan.setTargetAtTime(position, now, 0.018);
    return;
  }
  const minTime = name === "slide" ? 0.047 : name === "bamboo" ? 0.04 : name === "coin" ? 0.011 : 0.02;
  if (now - (last.get(name) ?? -1) < minTime || live.size > 14) return;
  if (!browsing) last.set(name, now);
  const variant = name === "throw"
    ? Math.floor(clamp(3 * strength + position * 0.8, 0, 2))
    : contact?.variant ?? Math.floor(Math.random() * (name === "bamboo" ? 6 : 3));
  const id = name + variant + (contact?.rim ? "-rim" : "") + (contact?.rebound ? "-bounce" : browsing ? "-brush" : "");
  let clip = clips.get(id);
  if (!clip) {
    clip = makeClip(context, name, variant, contact, browsing);
    clips.set(id, clip);
  }
  const source = context.createBufferSource(),
    gain = context.createGain(),
    panner = context.createStereoPanner();
  source.buffer = clip;
  panner.pan.value = position;
  let level = loudness[name] * directGain(position);
  if (browsing) {
    level *= sweep && now - sweep.start < 0.36 ? 0.45 : 0.66;
    sweep = { start: now, pan: panner.pan };
    source.playbackRate.value = 0.73 + strength * 0.16 + variant * 0.03;
  } else if (name === "throw") {
    level *= 0.84;
    source.playbackRate.value = 0.78 + strength * 0.34 + position * 0.075;
  } else source.playbackRate.value = contact?.rate ?? 0.86 + strength * 0.22 + Math.random() * 0.095;
  const damping = contact && context.createBiquadFilter();
  if (contact && damping) {
    // A low, broad impact loses its top end sooner than an edge strike.
    // Keep this continuous per hit instead of caching a new clip per angle.
    damping.type = "lowpass";
    damping.Q.value = -3;
    damping.frequency.setValueAtTime(contact.cutoff, now);
    damping.frequency.exponentialRampToValueAtTime(contact.cutoff * 0.46, now + contact.decay * 0.45);
    // More dynamic headroom for small rebounds. Avoid retriggering a loud
    // sample tail when the coin is already rolling to a stop.
    gain.gain.setValueAtTime(level * contact.distanceGain * coinAttackGain(strength, contact.rebound), now);
    gain.gain.setTargetAtTime(0, now + 0.012, contact.decay / 4);
  } else gain.gain.value = level * (0.22 + 0.78 * strength);
  bus.gain.setTargetAtTime(0.86, now, 0.004);
  if (damping) {
    source.connect(damping);
    damping.connect(gain);
  } else source.connect(gain);
  gain.connect(panner);
  panner.connect(bus);
  live.add(source);
  source.onended = () => {
    if (sweep?.pan === panner.pan) sweep = undefined;
    source.disconnect();
    damping?.disconnect();
    gain.disconnect();
    panner.disconnect();
    live.delete(source);
  };
  source.start();
  if (name === "coin" && contact && strength >= 0.22 && context.state === "running") {
    for (const notify of coinListeners) notify(strength);
  }
}

let cat: HTMLAudioElement | null = null;
let lastMeow = -Infinity;
let visitor = "";
type Call = { audio: HTMLAudioElement; clip: "lot" | "coins" | "tarot" | "chirp" };
let activeCall: Call | null = null;
const listeners = new Set<(call: Call) => void>();

/** A close-up can finish decoding after the sound has already started. */
export function listenForCall(method: string, onCall: (call: Call) => void) {
  const hear = (call: Call) => {
    if (visitor === method && !call.audio.paused && !call.audio.ended) onCall(call);
  };
  listeners.add(hear);
  if (activeCall) hear(activeCall);
  return () => listeners.delete(hear);
}

export function meow(method: "lot" | "coins" | "tarot", response?: "purr" | "chirp") {
  if (!context || document.hidden) return;
  const now = performance.now();
  if (visitor === method && now - lastMeow < (response ? 900 : 1700)) return;
  visitor = method;
  lastMeow = now;
  cat?.pause();
  const purr = method === "lot" ? "purr" : method + "-purr";
  const clip = response === "purr" ? purr : (response ?? method);
  cat = new Audio("/audio/pavilion/" + clip + ".wav");
  activeCall = null;
  if (response !== "purr") {
    const call: Call = { audio: cat, clip: response ?? method };
    cat.onplaying = () => {
      if (cat !== call.audio) return;
      activeCall = call;
      for (const notify of listeners) notify(call);
    };
  }
  cat.volume =
    response === "purr" ? { lot: 0.67, coins: 0.55, tarot: 0.62 }[method] : response === "chirp" ? 0.47 : 0.78;
  if (response) {
    cat.preservesPitch = false;
    cat.playbackRate = { lot: 1, coins: 0.89, tarot: 1.08 }[method];
  }
  void cat.play().catch(() => {
    /* A missing cat sound must not block the ritual. */
  });
}
