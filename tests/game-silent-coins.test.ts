import { describe, expect, it } from "vitest";
import { explain } from "../src/lib/game/explain";
import { SILENT_QUESTION } from "../src/lib/game/silent";
import { fullName, HEXAGRAMS, LINE_NAMES, TRIGRAMS, type CoinLine, type Hexagram } from "../src/lib/ritual/iching";

const bits = (hex: Hexagram) => [...TRIGRAMS[hex.lower].lines, ...TRIGRAMS[hex.upper].lines];
const answer = (lines: CoinLine[]) => explain(SILENT_QUESTION, { method: "coins", lines }).split("\n\n");

describe("玄机的默念解读", () => {
  // Build throws in reverse from a known pair. Every original line can
  // either stay put or move, so 64 × 64 covers all 4^6 possible casts.
  it.each(HEXAGRAMS)("$name 的六十四种动静组合与实际掷钱相符", primary => {
    const start = bits(primary);
    const prompts = new Set<string>();
    const actions = new Set<string>();
    const results = new Set<string>();
    for (const end of HEXAGRAMS) {
      const finish = bits(end);
      const lines = start.map((yang, i): CoinLine => {
        if (yang === finish[i]) return yang ? 7 : 8;
        return yang ? 9 : 6;
      });
      const moved = LINE_NAMES.filter((_, i) => start[i] !== finish[i]);
      const parts = answer(lines);
      expect(parts).toHaveLength(3);
      const [clue, thought, action] = parts;
      expect(clue).toContain(`下卦${primary.lower}（${TRIGRAMS[primary.lower].image}）`);
      expect(clue).toContain(`上卦${primary.upper}（${TRIGRAMS[primary.upper].image}）`);
      expect(clue).toContain(`本卦是「${fullName(primary)}」`);
      if (!moved.length) {
        expect(clue).toMatch(/六爻都静。$/);
        expect(clue).not.toMatch(/动|变成/);
      } else {
        const who = moved.length === 6 ? "六爻全" : moved.map(pos => pos + "爻").join("、");
        expect(clue.split("。")[1]).toBe(`${who}动，变成「${fullName(end)}」`);
        expect(clue).not.toContain("静");
      }
      expect(thought).toMatch(/在下|钱/);
      expect(thought.match(/？/g)).toHaveLength(1);
      expect(action.length).toBeGreaterThan(10);
      expect(parts.join("")).not.toMatch(/undefined|心中默念|我猜你|你想问的是|读心|说出来|注定|一定会|将会/);
      prompts.add(thought.split("。").at(-1)!);
      actions.add(action);
      results.add(lines.join(""));
    }
    expect(results.size).toBe(64);
    expect(prompts.size).toBe(64);
    expect(actions.size).toBe(64);
  });

  it("六次都没掷出三枚同面时，只数一字两背和两字一背", () => {
    expect(answer([7, 7, 7, 7, 7, 7])[1]).toContain("六回都是一字两背");
    expect(answer([8, 8, 8, 8, 8, 8])[1]).toContain("六回都是两字一背");
    expect(answer([7, 8, 8, 7, 8, 8])[1]).toContain("两回一字两背，四回两字一背");
  });

  it("同一卦只改一掷，能指认是第几次、三字还是三背", () => {
    const [, start, firstStep] = answer([7, 7, 7, 7, 7, 7]);
    const [clue, turn, nextStep] = answer([9, 7, 7, 7, 7, 7]);
    expect(clue).toContain("初爻动，变成「天风姤」");
    expect(turn).toContain("第一掷，三枚铜钱全是字");
    expect(turn).not.toEqual(start);
    expect(nextStep).not.toEqual(firstStep);
    expect(answer([8, 8, 8, 8, 8, 6])[1]).toContain("第六掷，三枚铜钱全是背");
  });

  it("多爻动只计同面的次数，自问呼应实际变卦", () => {
    const [clue, thought, action] = answer([6, 9, 6, 9, 6, 9]);
    expect(clue).toContain("火水未济」。六爻全动，变成「水火既济」");
    expect(thought).toContain("三回全是字，三回全是背");
    expect(thought).toContain("水在火上");
    expect(action).toContain("壶盖");
    expect(answer([9, 8, 9, 8, 7, 7])[1]).toContain("两回全是字");
    expect(answer([6, 8, 7, 6, 6, 7])[1]).toContain("三回全是背");
  });
});
