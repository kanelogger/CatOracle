import { describe, expect, it } from "vitest";
import { evidence } from "../src/lib/game/explain";
import { parseOutcome } from "../src/lib/game/visit";
import calls from "./fixtures/fixed-draw-calls.json";

describe("fixed examples for the three tables", () => {
  it.each([
    [calls.midReversed, "第 3 签，中签", "月有阴晴时", "逆位", "冒失、犹豫、错过起点"],
    [calls.lowUpright, "第 5 签，下下签", "雷声震屋瓦", "正位", "新的开始、冒险、天真"],
  ] as const)("replays the recorded coin faces, slip and card independently (%s)", (queue, grade, poem, direction, meaning) => {
    expect(queue).toHaveLength(21);
    const lines = Array.from({ length: 6 }, (_, i) =>
      queue.slice(i * 3, i * 3 + 3).reduce((line, face) => line + face, 6),
    );
    const coins = parseOutcome({ method: "coins", lines });
    expect(coins?.method).toBe("coins");
    expect(evidence(coins!)).toContain("乾为天");
    const slip = evidence({ method: "lot", number: queue[18] + 1 });
    expect(slip).toContain(grade);
    expect(slip).toContain(poem);
    const card = evidence({ method: "tarot", index: queue[19], reversed: queue[20] === 1 });
    expect(card).toContain("「愚者」" + direction);
    expect(card).toContain(meaning);
  });
});
