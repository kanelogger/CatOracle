import { describe, expect, it } from "vitest";
import { DEMO_DRAW } from "../src/lib/demo";
import { oracleMessages } from "../src/lib/server/prompt";

describe("oracle prompt", () => {
  it.each([
    ["2026-11-10T15:59:59Z", "2026-11-10"],
    ["2026-11-10T16:00:00Z", "2026-11-11"],
    ["2026-12-31T16:00:00Z", "2027-01-01"],
  ])("targets the Shanghai calendar date for %s when no date is given", (instant, expected) => {
    const [, user] = oracleMessages("明天会怎样？", DEMO_DRAW, undefined, new Date(instant));
    expect(user.content).toContain(`在 ${expected} 的吉凶`);
    expect(user.content).toContain(`当前北京时间日期：${expected}`);
    expect(user.content).toContain("按今天理解");
  });

  it("keeps the inspiration prompt, the JSON contract and the draw clues", () => {
    const [system, user] = oracleMessages("我明天的面试", DEMO_DRAW, "2026-11-19", new Date("2026-11-10T00:00:00Z"));
    expect(system.content).toContain("不要搜索网络");
    expect(system.content).toContain("紫微斗数、奇门遁甲、梅花易数、占星术、塔罗牌");
    expect(system.content).toContain('"verdict"');
    expect(user.content).toContain("<对象>我明天的面试</对象> 在 2026-11-19 的吉凶");
    expect(user.content).toContain("第 24 签");
    expect(user.content).toContain("愚者");
    expect(user.content).toContain("天蝎座");
    expect(user.content).toContain("风山渐");
  });
});
