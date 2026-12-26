import { describe, expect, it } from "vitest";
import * as RAPIER from "@dimforge/rapier3d-compat";
import { LOT_COUNT } from "@/lib/ritual/lots";
import { readCoins, type CoinLine } from "@/lib/ritual/iching";
import {
  countLine,
  coinTimbre,
  fillTube,
  highestSlip,
  previewSlip,
  shake,
  tossCoins,
  type CoinPose,
  type Contact,
  type Face,
} from "@/components/game/physical-motion";
import { bambooPose, bronze, coinThickness, lacquer } from "@/components/game/physical-light";
import { castHint, seal, traceTarget } from "@/components/game/physical-tally";

const tap = { dx: 0, dy: 0, distance: 0, ms: 0 };
const swipe = { dx: 38, dy: -171, distance: 187, ms: 133 };
const initial: Face[] = ["head", "tail", "head"];

function seeded(seed: number) {
  return (limit: number) => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return Math.floor((seed / 0x100000000) * limit);
  };
}

describe("手上作法", () => {
  it("reveals each trigram only after its third toss and preserves changing lines until the final reading", () => {
    expect(seal([7, 8], 0)).toBeUndefined();
    expect(seal([7, 8, 7, 9, 6], 3)).toBeUndefined();
    expect(seal([9, 6, 7], 0)).toEqual({ name: "离", image: "火" });
    for (let i = 0; i < 64; i++) {
      const lines = Array.from({ length: 6 }, (_, j): CoinLine => i & (1 << j) ? 9 : 6);
      const { primary } = readCoins(lines);
      expect(seal(lines.slice(0, 3), 0)?.name).toBe(primary.lower);
      expect(seal(lines, 3)?.name).toBe(primary.upper);
    }
  });
  it("explains the actual cast and directs all three traces to the newest line", () => {
    expect(castHint([6], false)).toContain("三背");
    expect(castHint([9], false)).toContain("老阳变阴");
    expect(castHint([7, 8], false)).toContain("两字一背");
    expect(castHint([9, 6, 7], false)).toContain("离为火");
    for (const i of [0, 1, 2]) {
      const low = traceTarget(i, 0, 1.28, 0.13);
      const high = traceTarget(i, 5, 1.28, 0.13);
      const moved = traceTarget(i, 0, 0, 0);
      expect(low.y).toBeGreaterThan(high.y);
      expect(low.x + 1.28 * 93.46).toBeCloseTo(moved.x);
      expect(low.y + 0.13 * 66.87).toBeCloseTo(moved.y);
    }
  });
  it("uses the incident face, velocity and distance to shape each bronze strike", () => {
    const base: Contact = { coin: 1, time: 0.65, power: 0.7, edge: 0, depth: 0, rebound: false, pan: 0.4 };
    const flat = coinTimbre([base])!;
    const rim = coinTimbre([{ ...base, edge: 1 }])!;
    const rebound = coinTimbre([{ ...base, rebound: true }])!;
    expect(flat.rim).toBe(false);
    expect(rim.rim).toBe(true);
    expect(rim.decay).toBeGreaterThan(flat.decay);
    expect(rebound.power).toBeLessThan(flat.power);
    expect(rebound.decay).toBeLessThan(flat.decay);
    expect(coinTimbre([{ ...base, depth: 0.6 }])!.power).toBeGreaterThan(flat.power);
    expect(coinTimbre([{ ...base, power: 0.95 }])!.rate).toBeGreaterThan(flat.rate);
    expect(coinTimbre([])).toBeUndefined();
  });

  it("balances simultaneous opposite hits and keeps the stronger impulse even if it arrives last", () => {
    const a: Contact = { coin: 0, time: 0.45, power: 0.9, edge: 0.9, depth: 0, rebound: false, pan: -0.7 };
    const b = { ...a, coin: 2, pan: 0.7 };
    expect(coinTimbre([a, b])!.pan).toBeCloseTo(0);
    const group = coinTimbre([{ ...a, power: 0.15 }, b])!;
    expect(group.variant).toBe(2);
    expect(group.pan).toBeGreaterThan(0.6);
    expect(group.power).toBeLessThanOrEqual(1);
  });
  it("keeps reflected light on the window side through a spin; edge-on coins retain a thin rim", () => {
    const flat = bronze(0, 0.055, 0);
    const halfTurn = bronze(0, 0.055, 0, { x: 0, y: 1, z: 0, w: 0 });
    expect(flat.highlightX + halfTurn.highlightX).toBeCloseTo(100);
    expect(flat.highlightY + halfTurn.highlightY).toBeCloseTo(100);
    expect(flat.exposure).toBeCloseTo(halfTurn.exposure);
    const angle = (-57 * Math.PI) / 360;
    const edge = bronze(0, 0.45, 0, { x: Math.sin(angle), y: 0, z: 0, w: Math.cos(angle) });
    expect(edge.profile * 0.872).toBeCloseTo(coinThickness, 5);
    expect(edge.cap).toBeLessThan(1);
    expect(flat.cap).toBeGreaterThan(45);
    expect(flat.cap).toBeLessThan(50);
  });

  it("projects the shadow aperture and the interior wall light across both faces", () => {
    const a = bronze(0, 0.055, 0);
    const b = bronze(0, 0.055, 0, { x: 0, y: 1, z: 0, w: 0 });
    const c = bronze(0, 0.055, 0, { x: 1, y: 0, z: 0, w: 0 });
    expect(a.shadow[0]).toBeCloseTo(1);
    expect(a.shadow[3]).toBeCloseTo(Math.cos((33 * Math.PI) / 180));
    a.shadow.forEach((n, i) => expect(n).toBeCloseTo(-b.shadow[i]));
    expect(a.wallX).toBeCloseTo(-b.wallX);
    expect(a.wallZ).toBeCloseTo(-b.wallZ);
    expect(a.side).toBe(-c.side);
    expect(a.wallZ).toBeCloseTo(-c.wallZ);
  });

  it("shades the far coin and separates the shadow as a coin or tube lifts", () => {
    const left = bronze(-1.28, 0.055, 0);
    const right = bronze(1.28, 0.055, 0);
    const high = bronze(-1.28, 2, 0);
    expect(left.exposure).toBeGreaterThan(right.exposure);
    expect(left.sheen).toBeGreaterThan(right.sheen);
    expect(high.shadowX).toBeGreaterThan(left.shadowX);
    expect(high.shadowY).toBeGreaterThan(left.shadowY);
    const raised = lacquer(9, 35, -38);
    const still = lacquer(0, 0, 0);
    expect(raised.shadow).toBeLessThan(still.shadow);
    expect(raised.beam).not.toBe(still.beam);
  });

  it("keeps a unique handful and responds to the direction of the shake", () => {
    const sticks = fillTube(() => 0);
    const idle = sticks.map(() => 0);
    expect(new Set(sticks.map((s) => s.number)).size).toBe(sticks.length);
    expect(sticks.every((s) => s.number >= 1 && s.number <= LOT_COUNT)).toBe(true);
    const right = shake(sticks, idle, 37, 3);
    const left = shake(sticks, idle, -37, 3);
    expect(highestSlip(left)).not.toEqual(highestSlip(right));
    expect(shake(sticks, right, -37, 3)).not.toEqual(left);
  });

  it("shows the slip the last wrist impulse will release without changing the next shake", () => {
    const sticks = fillTube(m => Math.floor((70 * m) / 100));
    let lift = sticks.map(() => 0);
    const stroke = { ...tap };
    for (const dx of [20, 20, 20, -20, -20]) {
      stroke.dx += dx;
      stroke.distance += Math.abs(dx);
      lift = shake(sticks, lift, dx, 0);
      const before = [...lift];
      const tip = previewSlip(sticks, lift, stroke)!;
      expect(tip.slot).toBe(highestSlip(shake(sticks, before, stroke.dx * 0.12, 1)));
      expect(lift).toEqual(before);
      expect(tip).not.toHaveProperty("number");
    }
    // The raw lift still favours slot 11. The old release kick moved it to slot 0.
    expect(sticks[highestSlip(lift)].number).toBe(63);
    expect(sticks[previewSlip(sticks, lift, stroke)!.slot].number).toBe(71);
  });

  it("keeps the tap threshold and previews both directions with the original impulse limits", () => {
    const sticks = fillTube(() => 0);
    const lift = sticks.map(() => 0);
    expect(previewSlip(sticks, lift, tap)).toBeNull();
    expect(previewSlip(sticks, lift, { ...tap, dx: 16, distance: 16 })).toBeNull();
    for (const direction of [-1, 1]) {
      const tip = previewSlip(sticks, lift, { dx: direction * 165, dy: -200, distance: 260, ms: 202 })!;
      expect(tip.heights).toEqual(shake(sticks, lift, direction * 12, 12));
      expect(tip.slot).toBe(direction === 1 ? 0 : 11);
    }
  });

  it("keeps rear slips darker and all roots behind the lip even at maximum lift", () => {
    for (const tilt of [-12, 0, 12]) {
      const poses = Array.from({ length: 12 }, (_, i) => bambooPose(i, 100, tilt));
      expect(new Set(poses.map((p) => p.order)).size).toBe(12);
      for (const pose of poses) {
        expect(pose.breadth).toBeGreaterThan(0.45);
        // The bamboo's bottom is at 98.2% of the source texture.
        const root =
          pose.top +
          0.85 * 70 +
          (0.982 - 0.85 + pose.rise / 100) * 70 * Math.cos((pose.angle * Math.PI) / 180);
        expect(root).toBeGreaterThan(47);
      }
    }
    expect(bambooPose(4, 0, 0).light).toBeGreaterThan(bambooPose(5, 0, 0).light);
  });

  it("reads three settled faces and rejects incomplete throws", () => {
    expect(countLine(["tail", "tail", "tail"])).toBe(6);
    expect(countLine(["head", "tail", "tail"])).toBe(7);
    expect(countLine(["tail", "head", "head"])).toBe(8);
    expect(countLine(["head", "head", "head"])).toBe(9);
    expect(() => countLine(["head"])).toThrow();
    expect(() => tossCoins(tap, ["head"])).toThrow();
  });

  it.each(["physical", "ballistic"])("leaves six %s throws scattered, legible and ready to lift again", async (mode) => {
    await RAPIER.init();
    const physics = mode === "physical" ? RAPIER : undefined;
    const strokes = [tap, swipe, { ...swipe, dx: -160 }, { ...swipe, dx: 160 }, { ...swipe, dy: 172 }, tap];
    const random = seeded(7);
    const reducedRandom = seeded(7);
    const lines: CoinLine[] = [];
    let from: CoinPose[] | null = null;
    const depths: number[] = [];
    for (const [turn, stroke] of strokes.entries()) {
      const previous: Face[] = from ? from.map((p) => p.face) : initial;
      const motion = tossCoins(stroke, previous, random, physics, { turn, from });
      const reduced = tossCoins(stroke, previous, reducedRandom, physics, { turn, from });
      try {
        const start = motion.sample(0);
        if (from) {
          const last = from;
          start.forEach((p, i) => {
            expect(p.x).toBeCloseTo(last[i].x, 5);
            expect(p.y).toBeCloseTo(last[i].y, 5);
            expect(p.z).toBeCloseTo(last[i].z, 5);
            expect(p.face).toEqual(last[i].face);
          });
        }
        for (let i = 1; i <= 42; i++) motion.sample(i / 30);
        const rest = motion.sample(1.55);
        expect(rest).toEqual(reduced.sample(1.55));
        rest.forEach(({ x, y, z, q, face }, i) => {
          expect(Math.abs(x)).toBeLessThan(1.76);
          expect(Math.abs(x) + 0.8 * z).toBeLessThan(1.61);
          expect(Math.abs(z)).toBeLessThan(0.56);
          expect(y).toBeLessThan(0.08);
          const normalY = 1 - 2 * (q.x ** 2 + q.z ** 2);
          expect(Math.abs(normalY)).toBeGreaterThan(0.99);
          expect(face).toEqual(normalY > 0 ? "head" : "tail");
          for (const other of rest.slice(0, i)) {
            const dx = Math.abs(x - other.x);
            expect(dx).toBeGreaterThan(0.63); // Leave labels visible on staggered pairs.
            expect(Math.hypot(dx, 0.82 * (z - other.z))).toBeGreaterThan(0.93);
          }
          depths.push(z);
        });
        lines.push(countLine(rest.map((p) => p.face)));
        from = rest;
      } finally {
        motion.dispose();
        reduced.dispose();
      }
    }
    expect(lines).toHaveLength(6);
    // A forced return to three wells used to erase all but ±0.16 of the depth.
    expect(Math.max(...depths) - Math.min(...depths)).toBeGreaterThan(0.5);
  });

  it("keeps the no-WASM toss playable with gesture-dependent flight", () => {
    const a = tossCoins(tap, initial, () => 1337);
    const b = tossCoins(swipe, initial, () => 1337);
    expect(b.release.power).toBeGreaterThan(a.release.power);
    expect(b.release.pan).toBeGreaterThan(a.release.pan);
    expect(b.sample(0.2)[0].y).toBeGreaterThan(a.sample(0.2)[0].y);
    expect(b.sample(1.5)[0].face).not.toEqual(a.sample(1.5)[0].face);
    a.dispose();
    b.dispose();
  });

  it("keeps clear landings still and allows a different stroke to change the actual line", async () => {
    await RAPIER.init();
    const gentle = tossCoins(tap, initial, seeded(7), RAPIER);
    const strong = tossCoins(swipe, initial, seeded(7), RAPIER);
    try {
      // This particular throw has finished bouncing by 1.15 s, with three
      // clear footprints away from their starting positions.
      const quiet = gentle.sample(1.15);
      const end = gentle.sample(1.55);
      quiet.forEach((p, i) => {
        expect(p.y).toBeLessThan(0.06);
        expect(Math.hypot(p.x - end[i].x, p.z - end[i].z)).toBeLessThan(0.005);
      });
      const other = strong.sample(1.55);
      expect(countLine(end.map((p) => p.face))).not.toBe(countLine(other.map((p) => p.face)));
    } finally {
      gentle.dispose();
      strong.dispose();
    }
  });

  it("uses fixed steps independent of display refresh rate and respects the floor", async () => {
    await RAPIER.init();
    const a = tossCoins(swipe, initial, () => 1337, RAPIER);
    const b = tossCoins(swipe, initial, () => 1337, RAPIER);
    try {
      expect(a.sample(0).map((p) => p.face)).toEqual(initial);
      expect(a.sample(0.2)[0].y).toBeGreaterThan(0.5);
      for (let i = 7; i < 32; i++) a.sample(i / 30);
      const poses = a.sample(1.6);
      expect(poses).toEqual(b.sample(1.6));
      for (const p of poses) {
        expect(p.y).toBeGreaterThan(0);
        expect(p.y).toBeLessThan(0.15);
        expect(Math.abs(p.x)).toBeLessThan(2.3);
      }
    } finally {
      a.dispose();
      b.dispose();
    }
  });

  it("matches sounds to table contacts and carries the last orientation into the next cast", async () => {
    await RAPIER.init();
    const hits: Contact[] = [];
    const first = tossCoins(swipe, initial, () => 5000, RAPIER, { onContact: (hit) => hits.push(hit) });
    try {
      first.sample(0.2);
      expect(hits).toHaveLength(0);
      const rest = first.sample(1.55);
      expect(new Set(hits.map((hit) => hit.coin))).toEqual(new Set([0, 1, 2]));
      expect(hits.every((hit) => hit.power > 0 && hit.power <= 1 && Math.abs(hit.pan) <= 1)).toBe(true);
      for (const i of [0, 1, 2]) {
        const group = hits.filter((h) => h.coin === i);
        expect(group[0].rebound).toBe(false);
        expect(group.slice(1).every(h => h.rebound)).toBe(true);
        expect(group.every(h => h.edge >= 0 && h.edge <= 1 && Math.abs(h.depth) <= 1)).toBe(true);
        expect(group.slice(1).every((hit, n) => hit.time - group[n].time >= 0.085)).toBe(true);
      }
      const faces = rest.map((p) => p.face);
      const second = tossCoins(tap, faces, () => 5000, RAPIER, { turn: 1, from: rest });
      try {
        const start = second.sample(0);
        expect(start.map((p) => p.face)).toEqual(faces);
        start.forEach((p, i) => {
          expect(p.q.w).toBeCloseTo(rest[i].q.w);
          expect(p.x).toBeCloseTo(rest[i].x);
        });
      } finally {
        second.dispose();
      }
    } finally {
      first.dispose();
    }
  });
});
