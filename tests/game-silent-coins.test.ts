import { expect, it } from "vitest";
import { notes } from "../src/lib/game/coin-notes";
import { coinReading } from "../src/lib/game/coin-reading";
import { changes } from "../src/lib/game/changes";
import { evidence, explain } from "../src/lib/game/explain";
import { SILENT_QUESTION } from "../src/lib/game/silent";
import { HEXAGRAMS, TRIGRAMS, fullName, type CoinLine } from "../src/lib/ritual/iching";

it("keeps the classical lines in throwing order, including use-nine and use-six", () => {
  expect(changes).toHaveLength(64);
  expect(new Set(changes.map(row => row[1])).size).toBe(64);
  expect(changes[0][2][0]).toBe("潜龙勿用。");
  expect(changes[0][2][5]).toContain("亢龙");
  expect(changes[0][2][6]).toContain("群龙无首");
  expect(changes[1][2][6]).toBe("利永贞。");
});

it.each(HEXAGRAMS)("reads $name for every combination of moving lines", primary => {
  const [text, reading, verses] = changes[primary.number - 1];
  expect(text).toContain(primary.name);
  expect(verses).toHaveLength(primary.number < 3 ? 7 : 6);
  const bits = [...TRIGRAMS[primary.lower].lines, ...TRIGRAMS[primary.upper].lines];
  for (let mask = 0; mask < 64; mask++) {
    const lines = bits.map((bit, i): CoinLine => mask & (1 << i) ? bit ? 9 : 6 : bit ? 7 : 8);
    const draw = { method: "coins" as const, lines };
    expect(explain(SILENT_QUESTION, draw)).toBe(reading);
    expect(explain("最近适合换工作吗？", draw)).toBe(notes[primary.number].jobChange);
    const cast = coinReading(lines, SILENT_QUESTION);
    const prompt = evidence(draw);
    expect(prompt).toContain(fullName(primary));
    const changed = bits.flatMap((bit, i) => mask & (1 << i) ? [i] : []);
    expect(cast.changing).toEqual(changed.map(i => i + 1));
    expect(cast.moving.map(row => row.original)).toEqual(changed.map(i => verses[i]));
    expect(cast.moving.map(row => row.plain)).toEqual(changed.map(i => notes[primary.number].lines[i]));
    for (const row of cast.moving) expect(prompt).toContain(row.name + "：" + row.original + "白话：" + row.plain);
    const expected = bits.map((bit, i) => mask & (1 << i) ? 1 - bit : bit);
    if (mask) {
      const hex = cast.resulting!;
      expect([...TRIGRAMS[hex.lower].lines, ...TRIGRAMS[hex.upper].lines]).toEqual(expected);
      expect(cast.end).toBe(changes[hex.number - 1][1]);
      expect(cast.turn.length).toBeGreaterThan(0);
      expect(prompt).toContain("之卦" + fullName(hex));
      expect(prompt).toContain(notes[hex.number].gloss);
    } else {
      expect(cast.resulting).toBeUndefined();
      expect(cast.end).toBeUndefined();
      expect(prompt).not.toMatch(/之卦|实际变爻/);
    }
    expect(!!cast.extra).toBe(mask === 63 && primary.number <= 2);
    if (cast.extra) expect(prompt).toContain(cast.extra.name + "：" + verses[6]);
    expect(prompt).not.toMatch(/undefined|NaN/);
  }
});

it("includes a complete reading for every figure, with the correct moving-line names", () => {
  expect(Object.keys(notes).map(Number)).toEqual(HEXAGRAMS.map(hex => hex.number));
  const names = ["初", "二", "三", "四", "五", "上"];
  for (const hex of HEXAGRAMS) {
    const entry = notes[hex.number];
    const values = [...TRIGRAMS[hex.lower].lines, ...TRIGRAMS[hex.upper].lines];
    const { moving } = coinReading(values.map(value => value ? 9 : 6), SILENT_QUESTION);
    expect(moving.map(row => row.name)).toEqual(values.map((bit, i) => {
      const digit = bit ? "九" : "六";
      return i === 0 || i === 5 ? names[i] + digit : digit + names[i];
    }));
    expect(entry.lines.length).toBe(6);
    expect(entry.cues.length).toBe(6);
    expect(entry.topics.length).toBe(3);
    for (const value of [entry.gloss, ...entry.lines, ...entry.cues, ...entry.image, ...entry.topics, entry.jobChange]) {
      expect(value.trim()).toBe(value);
      expect(value).not.toMatch(/TODO|undefined|□|[卦]象待补/);
      expect(value.length).toBeGreaterThan(2);
    }
  }
});

it("keeps both approved examples and separates unrelated questions", () => {
  const change = "最近适合换工作吗？";
  const pair: CoinLine[] = [8,7,8,6,8,6];
  const first = coinReading(pair, change);
  expect(first.moving.map(row => row.name)).toEqual(["六四", "上六"]);
  expect(first.turn).toContain("可以开始找");
  expect(first.end).toContain("再递辞呈");
  expect(coinReading(pair, "他喜欢我吗？").start).toBe(notes[7].topics[0]);
  expect(coinReading(pair, "财运怎么样？").start).toBe(notes[7].topics[2]);
  expect(coinReading(pair, SILENT_QUESTION).turn).not.toContain("团队");
  const second = coinReading([7,8,7,8,9,8], change);
  expect(second.moving.map(row => row.name)).toEqual(["九五"]);
  expect(second.turn).toContain("头衔");
  expect(second.resulting?.number).toBe(36);
});
