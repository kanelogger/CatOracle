import { expect, it } from "vitest";
import { addImpact, bambooResponse, coinAttackGain, directGain, spaceFor, spatialClip } from "@/components/game/acoustics";
import type { Cue } from "@/components/game/foley";
import { coinEnvelope } from "@/components/game/music";
import { coinTimbre, type Contact } from "@/components/game/physical-motion";

const rate = 32000;

it("reproduces the damped partials and contact noise, including clipped and overlapping impacts", () => {
  const samples = new Float32Array(rate);
  const reference = new Float32Array(rate);
  const noise = (i: number) => (i % 23) / 11 - 1;
  for (const [start, amplitude, decay, grit, modes] of [
    [0, .83, .052, .65, [113, 178, 388, 599, 1476]],
    [2100, .4, .052, .21, [1217, 2061, 3248, 5077, 8173]],
    [29000, .11, .158, .38, [206, 586, 1113]],
  ] as const) {
    let index = 0, previous = 0;
    addImpact(samples, rate, start, amplitude, [...modes], decay, grit, () => noise(index++));
    const n = Math.min(rate - start, Math.ceil(rate * decay * 7));
    expect(index).toBe(n);
    for (let j = 0; j < n; j++) {
      const t = j / rate;
      const tone = modes.reduce<number>((sum, hz, i) =>
        sum + Math.sin(2 * Math.PI * t * hz) * Math.exp(-t * (1 + i * .23) / decay) / (1 + i * .47), 0);
      previous = previous * .31 + noise(j) * .69;
      reference[start + j] += amplitude * (tone * (1 - grit * .47)
        + previous * grit * 3.4 * Math.exp(-t / .004)) * (1 - Math.exp(-t * 4200));
    }
  }
  expect(samples.every((v, i) => Math.abs(v - reference[i]) < 1e-6)).toBe(true);
});

// The helper writes directly to a Web Audio buffer. Only substitute the
// allocator; all filtering and delays here are the production calculations.
function impulse(cue: Cue, value = 1) {
  const ctx = {
    createBuffer(n: number, length: number) {
      const channels = Array.from({ length: n }, () => new Float32Array(length));
      return { getChannelData: (ch: number) => channels[ch] };
    },
  } as unknown as BaseAudioContext;
  const mono = new Float32Array(rate / 10);
  mono[0] = value;
  const buffer = spatialClip(ctx, cue, mono, rate);
  return [buffer.getChannelData(0), buffer.getChannelData(1)];
}

it("keeps four distinct spaces with prompt direct sound and short early reflections", () => {
  expect(spaceFor("bamboo")).toBe(spaceFor("stick"));
  expect(spaceFor("slide")).toBe(spaceFor("flip"));
  expect(spaceFor("coin")).toBe(spaceFor("throw"));
  const firsts = new Set<number>();
  for (const cue of ["gate", "bamboo", "coin", "slide"] as const) {
    const [left, right] = impulse(cue);
    expect(left[0]).toBeCloseTo(Math.SQRT1_2, 6);
    expect(right[0]).toBe(left[0]);
    const first = left.findIndex((s, i) => i > 0 && s !== 0);
    expect(first).toBeGreaterThan(rate * 0.003);
    expect(first).toBeLessThan(rate * 0.017);
    expect(left[first]).not.toBe(right[first]);
    expect(left.length).toBeLessThan(rate * 0.18);
    expect(Math.max(...left.slice(1), ...right.slice(1))).toBeLessThan(0.14);
    firsts.add(first);
  }
  expect(firsts.size).toBe(4);
});

it("keeps the dry impulse at the same stereo position and level as mono playback", () => {
  for (const pan of [-0.78, -0.4, 0, 0.4, 0.78]) {
    const angle = (Math.abs(pan) * Math.PI) / 2;
    const base = directGain(pan) * Math.SQRT1_2;
    const far = base * Math.cos(angle),
      near = base * (1 + Math.sin(angle));
    expect(near * near + far * far).toBeCloseTo(1, 6);
    expect(near).toBeCloseTo(Math.sin(((1 + Math.abs(pan)) * Math.PI) / 4), 6);
  }
});

it("does not carry a previous reflection into silence", () => {
  impulse("reveal");
  for (const channel of impulse("reveal", 0)) expect(channel.every((n) => n === 0)).toBe(true);
});

it("softens the wood attack and confines the hollow reflection to the bamboo tube", () => {
  const stick = new Float32Array(rate / 8);
  stick[0] = 1;
  const tube = stick.slice();
  bambooResponse(stick, rate, false);
  bambooResponse(tube, rate, true);
  expect(stick[0]).toBeLessThan(0.6);
  expect(tube[0]).toBeLessThan(stick[0]);
  const echo = Math.round(rate * 0.0027);
  expect(stick[echo]).toBeLessThan(0.0001);
  expect(tube[echo]).toBeGreaterThan(0.05);
  expect(tube[2 * echo]).toBeLessThan(tube[echo]);
  expect(Math.max(...tube.slice(rate / 10).map(Math.abs))).toBeLessThan(0.0001);
});

it("changes the colour and weight with impact site without changing the coin", () => {
  const hit: Contact = { coin: 1, time: 0.58, power: 0.8, edge: 0.53, depth: 0, pan: 0, rebound: false };
  const at = (update: Partial<Contact>) => coinTimbre([{ ...hit, ...update }])!;
  const middle = at({});
  const lip = at({ pan: 0.75 });
  const near = at({ depth: 0.5 });
  const far = at({ depth: -0.5 });
  expect(lip.cutoff).toBeGreaterThan(middle.cutoff * 1.5);
  expect(lip.decay).toBeGreaterThan(middle.decay);
  expect(at({ pan: -0.75 }).cutoff).toBe(lip.cutoff);
  expect(near.distanceGain).toBeGreaterThan(far.distanceGain);
  expect(near.cutoff).toBeGreaterThan(far.cutoff);
  expect(at({ edge: 0.96 }).cutoff).toBeGreaterThan(at({ edge: 0.08 }).cutoff * 2);
  expect(at({ rebound: true }).cutoff).toBeLessThan(middle.cutoff);
  expect([middle, lip, near, far].every(tone => tone.variant === hit.coin)).toBe(true);
});

it("lifts quiet contacts more than loud ones without boosting the rebounds", () => {
  let last = 0, compensation = Infinity;
  for (const power of [0.1, 0.25, 0.5, 0.75, 1]) {
    const primary = coinAttackGain(power, false);
    const rebound = coinAttackGain(power, true);
    const boost = 20 * Math.log10(primary / rebound);
    expect(rebound).toBeCloseTo(0.06 + 0.94 * power);
    expect(primary).toBeGreaterThan(last);
    expect(boost).toBeGreaterThan(0);
    expect(boost).toBeLessThan(Math.min(1.7, compensation));
    last = primary;
    compensation = boost;
  }
  expect(compensation).toBeLessThan(0.5);
});

it("lets the edge ring, damps a flat landing and shortens a real rebound", () => {
  const flat: Contact = { coin: 2, time: 0.5, power: 0.8, edge: 0.08, depth: 0.2, pan: 0.4, rebound: false };
  const rim = { ...flat, edge: 0.95 };
  const bounce = { ...rim, time: 0.72, power: 0.29, rebound: true };
  const stone = coinTimbre([flat])!;
  const ring = coinTimbre([rim])!;
  const tail = coinTimbre([bounce])!;
  expect(stone).toMatchObject({ variant: 2, rim: false, rebound: false });
  expect(ring).toMatchObject({ variant: 2, rim: true, rebound: false });
  expect(tail).toMatchObject({ variant: 2, rim: true, rebound: true });
  expect(ring.rate - stone.rate).toBeGreaterThan(0.1);
  expect(ring.decay).toBeGreaterThan(2 * stone.decay);
  expect(tail.power).toBeLessThan(stone.power * 0.3);
  expect(tail.decay).toBeLessThan(stone.decay);
  // When a bounce shares a frame with a fresh strike, the louder impact
  // owns the sound. Repeating the same physics must produce the same tone.
  const other = { ...flat, coin: 1 };
  expect(coinTimbre([bounce, other])).toMatchObject({ variant: 1, rim: false, rebound: false });
  expect(coinTimbre([rim])).toEqual(ring);
});

it("keeps the strike pitch and decay bounded as the contact rolls from face to rim", () => {
  for (const rebound of [false, true]) {
    for (const power of [0.08, 0.55, 1]) {
      let previousRate = 0, previousDecay = 0;
      for (const edge of [0, 0.12, 0.5, 0.62, 0.63, 0.95, 1]) {
        const tone = coinTimbre([{ coin: 0, time: 0.54, power, edge, depth: 0, pan: 0, rebound }])!;
        expect(tone.rate).toBeGreaterThan(previousRate);
        expect(tone.rate).toBeLessThan(1.16);
        expect(tone.decay).toBeGreaterThan(previousDecay);
        expect(tone.decay).toBeLessThan(0.36);
        previousRate = tone.rate;
        previousDecay = tone.decay;
      }
    }
  }
});

it("leaves the score alone until impact and smoothly restores it after a short hold", () => {
  const dip = coinEnvelope();
  expect(dip.gain(500)).toBe(1);
  dip.hit(500, 1);
  expect(dip.gain(500)).toBeLessThan(0.8);
  expect(dip.gain(508)).toBeLessThan(dip.gain(500));
  expect(dip.gain(516)).toBeCloseTo(0.565);
  expect(dip.gain(595)).toBe(dip.gain(516));
  expect(dip.gain(710)).toBeCloseTo((1 + 0.565) / 2);
  expect(dip.gain(825)).toBe(1);
  expect(dip.gain(1500)).toBe(1);
});

it("shares one dip across three coins and releases from the current gain if sound is turned off", () => {
  const dip = coinEnvelope();
  dip.hit(0, 1);
  dip.hit(35, 0.8);
  dip.hit(80, 0.4);
  expect(dip.gain(160)).toBeCloseTo(0.565);
  const during = dip.gain(170);
  dip.hit(170, 0);
  expect(dip.gain(170)).toBe(during);
  expect(dip.gain(215)).toBeGreaterThan(during);
  expect(dip.gain(400)).toBe(1);
  dip.hit(1450, 0.3);
  expect(dip.gain(1500)).toBeGreaterThan(during);
  expect(dip.gain(1800)).toBe(1);
});
