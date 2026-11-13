import { describe, expect, it } from "vitest";
import { DEMO_DRAW, DEMO_RESULT } from "../src/lib/demo";
import { DEMO_LABEL, DEMO_VERSION, demoReadingFromDraw } from "../src/lib/demo-reading";
import { describeDraw } from "../src/lib/ritual/draw";
import { fullName } from "../src/lib/ritual/iching";

describe("demo v0.1 local reading", () => {
  it("quotes this draw and does not reuse the fixed essay", () => {
    const date = "2026-11-19";
    const details = describeDraw(DEMO_DRAW, date);
    const reading = demoReadingFromDraw("我明天的面试", DEMO_DRAW, date);
    const joined = [
      reading.summary,
      reading.advice,
      ...reading.poem,
      ...reading.arts.map((art) => `${art.headline} ${art.text}`),
    ].join("\n");

    expect(reading).not.toEqual(DEMO_RESULT);
    expect(reading.title).not.toBe(DEMO_RESULT.title);
    expect(reading.poem).toEqual(details.lot.poem);
    expect(joined).toContain(`第 ${details.lot.number} 签`);
    expect(joined).toContain(details.lot.level);
    expect(joined).toContain(fullName(details.coins.primary));
    expect(joined).toContain(fullName(details.meihua.hexagram));
    expect(joined).toContain(details.tarot.name);
    expect(joined).toContain("天蝎座");
    expect(joined).not.toContain(DEMO_LABEL);
    expect(joined).not.toContain(DEMO_VERSION);
    const meaning = details.tarot.reversed ? details.tarot.reversedMeaning : details.tarot.uprightMeaning;
    expect(reading.advice).toBe(`牌面自己写着：${meaning}。`);
    expect(reading.advice).not.toContain("面试");
    expect(reading.arts.map((art) => art.key)).toEqual(["ziwei", "qimen", "meihua", "astro", "tarot"]);
  });

  it("changes the quoted names when the draw changes", () => {
    const first = demoReadingFromDraw("同一问题", DEMO_DRAW, "2026-11-19");
    const other = demoReadingFromDraw("同一问题", {
      ...DEMO_DRAW,
      lot: DEMO_DRAW.lot === 1 ? 2 : 1,
      tarot: { index: 17, reversed: true },
    }, "2026-11-23");
    expect(other.summary).not.toContain(`第 ${describeDraw(DEMO_DRAW, "2026-11-19").lot.number} 签`);
    expect(other.summary).toContain("第 1 签");
    expect(other.arts.find((art) => art.key === "tarot")?.text).toContain("星星");
    expect(other.arts.find((art) => art.key === "astro")?.text).toContain("射手座");
    expect(first.arts.find((art) => art.key === "tarot")?.text).not.toContain("星星");
  });

  it("is stable for the same draw and date", () => {
    const again = demoReadingFromDraw("我明天的面试", DEMO_DRAW, "2026-11-19");
    expect(demoReadingFromDraw("我明天的面试", DEMO_DRAW, "2026-11-19")).toEqual(again);
  });
});
