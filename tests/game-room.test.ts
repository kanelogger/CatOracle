import { describe, expect, it } from "vitest";
import { hallCamera } from "../src/components/game/room";

describe("hall framing", () => {
  it("puts names below the tray when the dialogue leaves enough space", () => {
    for (const [w, h] of [[1440, 900], [1366, 768], [1280, 720], [1920, 1080]]) {
      const { top, height, shelf } = hallCamera(w, h, 0, 0);
      const label = top + height * (0.17 + 0.63 * 1.073);
      expect(shelf).toBe(true);
      expect(label).toBeGreaterThan(top + height * 792 / 941);
      expect(label + Math.min(w * 0.017, 26) * 1.2 + 4).toBeLessThan(0.955 * h - 44);
      expect(top + height * 66 / 941).toBeGreaterThan(0);
      expect(hallCamera(w, h, 0, 1).shelf).toBe(false);
    }
    expect(hallCamera(844, 390, 0, 0).shelf).toBe(false);
    expect(hallCamera(390, 844, 0, 0).shelf).toBe(false);
  });

  it("keeps the candle wax and lantern in the centred wide shot", () => {
    for (const [w, h] of [[1440, 900], [1920, 1080], [2560, 1080]]) {
      const { left, width } = hallCamera(w, h, 0, 0);
      expect(left + width * 10 / 1672).toBeGreaterThan(0);
      expect(left + width * 1629 / 1672).toBeLessThan(w);
    }
  });

  it("covers both edges through a pan and keeps the original proportions", () => {
    for (const [w, h] of [[390, 844], [820, 700], [1440, 900], [896, 414]]) {
      for (const x of [-4.7, -2.18, 0, 0.064, 2.45, 4.85]) {
        for (const z of [0, 0.5, 1]) {
          const { left, width, height } = hallCamera(w, h, x, z);
          expect(left).toBeLessThanOrEqual(0);
          expect(left + width).toBeGreaterThanOrEqual(w - 0.001);
          expect(width / height).toBeCloseTo(1672 / 941);
          if (w < h) expect(width).toBeCloseTo((h * 1.21) / (1 - 0.31 * z));
        }
      }
    }
  });
});
