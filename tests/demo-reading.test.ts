import { describe, expect, it } from "vitest";
import { explain } from "../src/lib/game/explain";
import type { Outcome } from "../src/lib/game/visit";

describe("local answers", () => {
  const question = "我今天的运势怎么样？";
  const examples: [Outcome, string, string][] = [
    [{ method: "lot", number: 3 }, "又得从头来", "「愚者」"],
    [{ method: "coins", lines: [9, 9, 9, 6, 6, 6] }, "终于不用你一个人", "第 3 签"],
    [{ method: "tarot", index: 0, reversed: true }, "「愚者」逆位", "本卦"],
  ];
  it.each(examples)("explains just the selected result, consistently (%o)", (outcome, clue, unrelated) => {
    const answer = explain(question, outcome);
    expect(answer).toContain(clue);
    expect(answer).not.toContain(unrelated);
    expect(answer).toBe(explain(question, outcome));
  });
});
