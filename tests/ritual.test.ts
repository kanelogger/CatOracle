import { describe, expect, it } from "vitest";
import { beijingDate } from "../src/lib/ritual/astro";
import { HEXAGRAMS, fullName, readCoins } from "../src/lib/ritual/iching";
import { LOTS, LOT_COUNT } from "../src/lib/ritual/lots";
import { TAROT } from "../src/lib/ritual/tarot";

describe("ritual tables", () => {
  it("has 100 numbered lots with four-line poems across all levels", () => {
    expect(LOT_COUNT).toBe(100);
    expect(LOTS.map((lot) => lot.number)).toEqual(Array.from({ length: 100 }, (_, i) => i + 1));
    for (const lot of LOTS) expect(lot.poem).toHaveLength(4);
    expect(new Set(LOTS.map((lot) => lot.level))).toEqual(new Set(["上上", "上", "中", "下", "下下"]));
  });

  it("has 64 hexagrams, one per trigram pair", () => {
    expect(HEXAGRAMS).toHaveLength(64);
    expect(new Set(HEXAGRAMS.map((h) => `${h.upper}${h.lower}`)).size).toBe(64);
    expect(fullName(HEXAGRAMS[0])).toBe("乾为天");
    expect(fullName(HEXAGRAMS[10])).toBe("地天泰");
  });

  it("has the 22 major arcana", () => {
    expect(TAROT).toHaveLength(22);
    expect(TAROT[17]).toMatchObject({ numeral: "XVII", name: "星星" });
  });
});

describe("coin casting", () => {
  it("reads old yin and old yang as changing lines", () => {
    const cast = readCoins([9, 9, 9, 6, 6, 6]);
    expect(fullName(cast.primary)).toBe("地天泰");
    expect(cast.changing).toEqual([1, 2, 3, 4, 5, 6]);
    expect(fullName(cast.resulting!)).toBe("天地否");
  });

  it("has no resulting hexagram without changing lines", () => {
    const cast = readCoins([7, 7, 7, 7, 7, 7]);
    expect(fullName(cast.primary)).toBe("乾为天");
    expect(cast.resulting).toBeUndefined();
  });
});

describe("default ritual date", () => {
  it("rolls over at midnight in Shanghai", () => {
    expect(beijingDate(new Date("2026-12-31T15:59:59Z"))).toBe("2026-12-31");
    expect(beijingDate(new Date("2026-12-31T16:00:00Z"))).toBe("2027-01-01");
  });
});
