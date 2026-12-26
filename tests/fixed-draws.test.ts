import { describe, expect, it } from "vitest";
import { evidence } from "../src/lib/game/explain";
import { parseOutcome } from "../src/lib/game/visit";
import calls from "./fixtures/fixed-draw-calls.json";

describe("fixed examples for the three tables", () => {
  it.each([
    [calls.midReversed, "第 3 签，下下签", "冲风冒雨去还归", "逆位", "鲁莽 / 粗心 / 分心"],
    [calls.lowUpright, "第 5 签，中平签", "一锄掘地要求泉", "正位", "开端 / 自由 / 纯真"],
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
