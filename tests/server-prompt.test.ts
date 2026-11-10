import { describe, expect, it } from "vitest";
import { oracleMessages } from "../src/lib/server/prompt";

describe("oracle date context", () => {
  it.each([
    ["2026-11-10T15:59:59Z", "2026-11-10"],
    ["2026-11-10T16:00:00Z", "2026-11-11"],
    ["2026-12-31T16:00:00Z", "2027-01-01"],
  ])("uses the Shanghai calendar date for %s", (instant, expected) => {
    const messages = oracleMessages(
      "明天会怎样？",
      undefined,
      new Date(instant),
    );
    expect(messages[0].content).toContain(
      `当前请求的北京时间日期：${expected}（Asia/Shanghai）`,
    );
    expect(messages[0].content).toContain("相对日期按上述北京时间理解");
  });

  it("preserves both user dates and states their precedence", () => {
    const question = "2026年11月19日会有好事吗？";
    const messages = oracleMessages(
      question,
      "2026-11-20",
      new Date("2026-11-10T00:00:00Z"),
    );
    expect(messages[0].content).toContain("问题中写出的明确日期优先");
    expect(messages[0].content).toContain("以关注日期作为解读目标");
    expect(messages[1].content).toContain("关注日期：2026-11-20");
    expect(messages[1].content).toContain(question);
  });
});
