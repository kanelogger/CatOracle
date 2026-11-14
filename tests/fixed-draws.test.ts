import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { demoReadingFromDraw } from "../src/lib/demo-reading";
import { createDraw, describeDraw, type RandomInt } from "../src/lib/ritual/draw";
import calls from "./fixtures/fixed-draw-calls.json";

function scripted(values: readonly number[]): RandomInt {
  let index = 0;
  return (max) => {
    const value = values[index];
    index += 1;
    if (!Number.isInteger(value) || value < 0 || value >= max) {
      throw new Error(`scripted random ${value} is outside 0..${max - 1}`);
    }
    return value;
  };
}

const now = new Date("2026-11-14T02:00:00.000Z");

describe("labeled fixed draws", () => {
  it("keeps the queue file free of a live-random override", () => {
    const raw = readFileSync(new URL("./fixtures/fixed-draw-calls.json", import.meta.url), "utf8");
    expect(raw).toContain("do not change the live draw");
    expect(calls.midReversed).toHaveLength(21);
    expect(calls.lowUpright).toHaveLength(21);
  });

  it("builds slip 3, 中, 愚者逆位", () => {
    const draw = createDraw("明日面试", now, scripted(calls.midReversed));
    const details = describeDraw(draw, "2026-11-19");
    const reading = demoReadingFromDraw("明日面试", draw, "2026-11-19");
    expect(details.lot.number).toBe(3);
    expect(details.lot.level).toBe("中");
    expect(details.tarot.name).toBe("愚者");
    expect(details.tarot.catName).toBe("流浪小猫");
    expect(details.tarot.reversed).toBe(true);
    expect(reading.title).toBe("中签·流浪小猫");
    expect(reading.poem).toEqual(["月有阴晴时", "人无常胜日", "平心过此关", "下回再出击"]);
    expect(reading.advice).toContain("冒失、犹豫、错过起点");
    expect(reading.summary).toContain("塔罗愚者逆位");
    expect(reading.verdict).toBe("平");
  });

  it("builds slip 5, 下下, 愚者正位", () => {
    const draw = createDraw("手机正位", now, scripted(calls.lowUpright));
    const details = describeDraw(draw, "2026-11-14");
    const reading = demoReadingFromDraw("手机正位", draw, "2026-11-14");
    expect(details.lot.number).toBe(5);
    expect(details.lot.level).toBe("下下");
    expect(details.tarot.reversed).toBe(false);
    expect(reading.title).toBe("下下签·流浪小猫");
    expect(reading.poem[0]).toBe("雷声震屋瓦");
    expect(reading.advice).toContain("新的开始、冒险、天真");
    expect(reading.summary).toContain("塔罗愚者正位");
    expect(reading.verdict).toBe("凶");
  });
});
