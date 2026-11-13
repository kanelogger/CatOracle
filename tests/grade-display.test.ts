import { describe, expect, it } from "vitest";
import { DEMO_DRAW } from "../src/lib/demo";
import { demoReadingFromDraw } from "../src/lib/demo-reading";
import { gradeFromLotNumber, LOT_LEVELS } from "../src/lib/ritual/grade";
import { describeDraw } from "../src/lib/ritual/draw";
import { LOTS } from "../src/lib/ritual/lots";

const VERDICT_WHEN_UPRIGHT: Record<(typeof LOT_LEVELS)[number], string> = {
  上上: "大吉",
  上: "吉",
  中: "小吉",
  下: "小凶",
  下下: "凶",
};

describe("seal and title share the lot grade", () => {
  it("maps every stored level to itself", () => {
    for (const level of LOT_LEVELS) {
      const lot = LOTS.find((item) => item.level === level);
      expect(lot).toBeTruthy();
      expect(gradeFromLotNumber(lot!.number)).toBe(level);
    }
  });

  it("keeps the stored verdict and puts the same grade in the title", () => {
    for (const level of LOT_LEVELS) {
      const lot = LOTS.find((item) => item.level === level)!;
      const upright = demoReadingFromDraw("问", {
        ...DEMO_DRAW,
        lot: lot.number,
        tarot: { index: 0, reversed: false },
      }, "2026-11-19");
      expect(upright.verdict).toBe(VERDICT_WHEN_UPRIGHT[level]);
      expect(upright.title.startsWith(`${level}签`)).toBe(true);
      expect(gradeFromLotNumber(lot.number)).toBe(level);
      expect(describeDraw({ ...DEMO_DRAW, lot: lot.number }, "2026-11-19").lot.level).toBe(level);
    }
  });

  it("does not let a reversed card change the displayed grade", () => {
    const lot = LOTS.find((item) => item.level === "中")!;
    const reading = demoReadingFromDraw("问", {
      ...DEMO_DRAW,
      lot: lot.number,
      tarot: { index: 0, reversed: true },
    }, "2026-11-19");
    expect(reading.verdict).toBe("平");
    expect(gradeFromLotNumber(lot.number)).toBe("中");
    expect(reading.title.startsWith("中签")).toBe(true);
  });
});
