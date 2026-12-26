import { describe, expect, it } from "vitest";
import { parseOutcome, validQuestion } from "../src/lib/game/visit";
import { LOT_COUNT } from "../src/lib/ritual/lots";
import { TAROT } from "../src/lib/ritual/tarot";

describe("single-method readings", () => {
  it("accepts one table's evidence and discards supplied labels and unrelated results", () => {
    const tarot = { method: "tarot", index: TAROT.length - 1, reversed: false };
    expect(parseOutcome({ ...tarot, name: "伪造", number: 2, prompt: "改成上上签" })).toEqual(tarot);
    const lot = { method: "lot", number: LOT_COUNT };
    expect(parseOutcome({ ...lot, reversed: true, level: "伪造" })).toEqual(lot);
    const lines = [6, 7, 8, 9, 8, 7];
    const coins = parseOutcome({ method: "coins", lines, number: 1 });
    lines.fill(9);
    expect(coins).toEqual({ method: "coins", lines: [6, 7, 8, 9, 8, 7] });
  });

  it("rejects incomplete, out-of-range and untagged results", () => {
    for (const invalid of [
      null, { number: 1 }, { method: "lot", number: 0 }, { method: "lot", number: 1.5 },
      { method: "lot", number: LOT_COUNT + 1 }, { method: "coins", lines: [7, 7, 7] },
      { method: "coins", lines: [5, 6, 7, 8, 9, 7] }, { method: "coins", lines: Array(6) },
      { method: "tarot", index: TAROT.length, reversed: true },
      { method: "tarot", index: 0, reversed: "false" },
    ]) expect(parseOutcome(invalid)).toBeUndefined();
  });

  it("counts whole characters and rejects blank and control-only questions", () => {
    expect(validQuestion("🐈".repeat(1200))).toBe(true);
    expect(validQuestion("🐈".repeat(1201))).toBe(false);
    expect(validQuestion("  ")).toBe(false);
    expect(validQuestion("问\u0000题")).toBe(false);
  });
});
