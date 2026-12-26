import { describe, expect, it } from "vitest";
import { eyeBounds, eyeGlints, gazeDirection, irisProjection, portraitCamera } from "../src/components/game/gaze";
import { lidBounds, portraits } from "../src/components/game/eyelids";
import { lickPose, muzzle } from "../src/components/game/muzzle";
import { pendulum, pins } from "../src/components/game/pendant";
import { callAperture } from "../src/components/game/call";

describe("cat calls", () => {
  it("closes the mouth in the gap between Moon's two syllables", () => {
    expect(callAperture("tarot", 0.35 + 0.125)).toBeGreaterThan(0.15);
    expect(callAperture("tarot", 0.35 + 0.9)).toBe(0);
    expect(callAperture("tarot", 0.35 + 1.05)).toBeGreaterThan(0.7);
    expect(callAperture("coins", 1.68)).toBe(0);
  });
  it("waits for the camera to settle before the first syllable, without delaying a pet response", () => {
    for (const clip of ["lot", "coins", "tarot"] as const) {
      const lead = clip === "tarot" ? 0.35 : 0.25;
      expect(callAperture(clip, lead)).toBe(0);
      expect(callAperture(clip, lead + 0.15)).toBeGreaterThan(0.1);
    }
    expect(callAperture("chirp", 0.35)).toBeGreaterThan(0.3);
  });
  it("keeps the gesture bounded and returns to rest for each recording", () => {
    for (const clip of ["lot", "coins", "tarot", "chirp"] as const) {
      expect(callAperture(clip, 0)).toBe(0);
      expect(callAperture(clip, 2.5)).toBe(0);
      const samples = Array.from({ length: 150 }, (_, n) => callAperture(clip, n / 60));
      expect(Math.max(...samples)).toBeGreaterThan(0.4);
      expect(Math.max(...samples)).toBeLessThanOrEqual(1);
      expect(Math.min(...samples)).toBe(0);
    }
  });
});

describe("hall to portrait camera", () => {
  // Measured at the centres of the original pupils, in source pixels.
  const eyes = [
    ["lot", [338, 348, 422.5, 356], [471, 282, 584, 314]],
    ["coins", [805.5, 358.5, 883.5, 358.5], [405.5, 272, 517, 271]],
    ["tarot", [1315, 382, 1390.5, 381], [445, 314, 545, 312]],
  ] as const;
  eyes.forEach(([method, hall, portrait], seat) => {
    it(`matches the pupil midpoint and spacing for ${method} across crops`, () => {
      const [ax, ay, bx, by] = hall;
      const [cx, cy, dx, dy] = portrait;
      for (const [w, h, y, x, v] of [
        [1440, 900, 0, 0.29, 0.38], [2560, 1080, 0, 0.29, 0.38],
        [390, 844 * 0.535, 0, method === "coins" ? 0.11 : 0.15, 0.2],
        [320, 222, 15, method === "coins" ? 0.04 : 0.08, 0.2],
      ]) {
        const k = Math.max(w / 1672, h / 941);
        const crop = { left: (w - 1672 * k) * x, top: y + (h - 941 * k) * v, scale: k };
        const { left, top, scale } = portraitCamera(method, crop);
        expect(left + (ax + bx) * scale / 2).toBeCloseTo(crop.left + (cx + dx) * k / 2, 6);
        expect(top + (ay + by) * scale / 2).toBeCloseTo(crop.top + (cy + dy) * k / 2, 6);
        expect(Math.hypot(ax - bx, ay - by) * scale).toBeCloseTo(Math.hypot(cx - dx, cy - dy) * k, 6);
      }
    });
    it(`fits the reflected light under each ${method} eyelid`, () => {
      for (const inHall of [true, false]) {
        const pair = inHall ? portraits.hall[seat] : portraits[method][0];
        const radius = inHall ? 5 : 6.5;
        eyeGlints(method, inHall).forEach(([x, y], i) => {
          const lid = lidBounds(pair[i]);
          expect(x - radius).toBeGreaterThan(lid.x);
          expect(y - radius).toBeGreaterThan(lid.y);
          expect(x + radius).toBeLessThan(lid.x + lid.width);
          expect(y + radius).toBeLessThan(lid.y + lid.height);
        });
      }
    });
  });
});

describe("cat gaze", () => {
  it("feathers off towards the edges without sending the pupil behind the eye", () => {
    expect(gazeDirection(0, 0)).toEqual({ x: 0, y: 0 });
    for (const x of [-1000, -2, 0, 2, 1000]) {
      for (const y of [-1000, -2, 0, 2, 1000]) {
        const d = gazeDirection(x, y);
        expect(Math.hypot(d.x, d.y)).toBeLessThanOrEqual(0.41);
        expect(Math.sign(d.x)).toBe(Math.sign(x));
        expect(Math.sign(d.y)).toBe(Math.sign(y));
      }
    }
  });

  it("preserves projected area for each head roll at the same viewing angle", () => {
    for (const roll of [-0.07, 0.04, 0.31]) {
      for (const [x, y] of [
        [0, 0],
        [-0.26, 0.18],
        [0.3, -0.15],
      ]) {
        const [a, b, c, d] = irisProjection(x, y, roll);
        expect(a * d - b * c).toBeCloseTo(Math.sqrt(1 - x * x - y * y), 9);
      }
    }
  });

  it("places the close-up eyes in the left part of the frame and the hall eyes in seat order", () => {
    const methods = ["lot", "coins", "tarot"] as const;
    let edge = 0;
    for (const m of methods) {
      const h = eyeBounds(m, true),
        near = eyeBounds(m);
      expect(h.left).toBeGreaterThan(edge);
      edge = h.left + h.width;
      expect(edge).toBeLessThan(1672);
      expect(near.left + near.width).toBeLessThan(1672 * 0.4);
      expect(near.width).toBeGreaterThan(h.width);
    }
  });
});

describe("tabby muzzle", () => {
  it("opens briefly and returns to the original closed portrait", () => {
    expect(lickPose(0)).toMatchObject({ radius: 0, length: 0 });
    expect(lickPose(0.5).length).toBeGreaterThan(28);
    expect(lickPose(1)).toMatchObject({ radius: 0, length: 0 });
    expect(lickPose(1.3).length).toBe(0);
  });

  it("curls against the nose before sweeping the right whisker pad", () => {
    const out = lickPose(0.18);
    const touch = lickPose(0.37);
    const sweep = lickPose(0.61);
    expect(out.tip.out).toBeGreaterThan(touch.tip.out);
    expect(Math.max(...touch.arc.map((p) => p.out))).toBeGreaterThan(touch.tip.out + 3);
    const x = touch.x + touch.length * Math.sin(touch.yaw);
    const y = touch.y - touch.length * Math.cos(touch.yaw);
    // Lower edge of the tabby's nose in the source portrait.
    expect(Math.hypot(x - 516, y - 367)).toBeLessThan(5);
    expect(sweep.x + sweep.length * Math.sin(sweep.yaw)).toBeGreaterThan(x + 6);
    expect(2 * touch.radius).toBeLessThan(touch.length);
  });

  it("keeps the sweep inside the muzzle at every phase", () => {
    for (let i = 0; i <= 60; i++) {
      const p = lickPose(i / 60);
      const x = p.x + p.length * Math.sin(p.yaw),
        y = p.y - p.length * Math.cos(p.yaw);
      expect(Math.abs(x - muzzle.x)).toBeLessThan(muzzle.width / 2);
      expect(Math.abs(y - muzzle.y)).toBeLessThan(muzzle.height / 2);
      expect(Math.hypot(p.x - 506.5, p.y - 387.5)).toBeLessThan(4);
      // A second fold would hide part of the front surface from the scanline.
      for (let j = p.fold + 1; j < p.arc.length; j++)
        expect(p.arc[j].up).toBeGreaterThanOrEqual(p.arc[j - 1].up);
    }
  });
});

describe("pendant motion", () => {
  it("starts at the pin, swings back and comes to rest without a jump", () => {
    for (const key of ["coins", "tarot"] as const) {
      expect(pendulum(key, 0)).toBe(0);
      expect(pendulum(key, 0.12)).toBeGreaterThan(0);
      expect(pendulum(key, 0.36)).toBeLessThan(0);
      for (let t = 0; t < 2.2; t += 1 / 60) {
        expect(Math.abs(pendulum(key, t))).toBeLessThanOrEqual(
          pins[key].amplitude * Math.exp(-pins[key].drag * t),
        );
      }
      expect(Math.abs(pendulum(key, 2.2))).toBeLessThan(0.004);
    }
  });

  it("gives the shorter crescent a quicker swing", () => {
    expect(pendulum("coins", 0.25)).toBeGreaterThan(0);
    expect(pendulum("tarot", 0.25)).toBeLessThan(0);
  });
});
