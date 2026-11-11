import { describe, expect, it } from "vitest";
import { DEMO_RESULT } from "../src/lib/demo";
import {
  extractJson,
  parseFinalReading,
  parsePartialReading,
  readingToMarkdown,
  sanitizeReading,
} from "../src/lib/reading-schema";

const full = JSON.stringify(DEMO_RESULT);

describe("streamed reading", () => {
  it("renders progressively from an unfinished JSON prefix", () => {
    const prefix = full.slice(0, full.indexOf('"arts"') + 60);
    const partial = parsePartialReading(prefix);
    expect(partial.verdict).toBe("小吉");
    expect(partial.title).toBe(DEMO_RESULT.title);
    expect(partial.arts?.[0]?.key).toBe("ziwei");
  });

  it("returns an empty view before any JSON arrives", () => {
    expect(parsePartialReading("")).toEqual({});
    expect(parsePartialReading("好的，")).toEqual({});
  });

  it("strips code fences and chatter", () => {
    expect(extractJson(`好的：\n\`\`\`json\n${full}\n\`\`\``)).toBe(full);
    expect(parseFinalReading(`\`\`\`json\n${full}\n\`\`\``)).toEqual(DEMO_RESULT);
  });
});

describe("final validation", () => {
  it("accepts a complete reading", () => {
    expect(parseFinalReading(full)).toEqual(DEMO_RESULT);
  });

  it("falls back to null for prose or incomplete readings", () => {
    expect(parseFinalReading("## 猫咪说\n今天不错")).toBeNull();
    expect(parseFinalReading(JSON.stringify({ verdict: "吉", title: "只有标题" }))).toBeNull();
    expect(parseFinalReading(JSON.stringify({ ...DEMO_RESULT, verdict: "超级吉" }))).toBeNull();
  });

  it("drops unknown art keys and trims oversized fields", () => {
    const reading = sanitizeReading({
      ...DEMO_RESULT,
      arts: [...DEMO_RESULT.arts, { key: "hack", headline: "x", text: "y" }],
      title: "标".repeat(500),
    });
    expect(reading?.arts.map((art) => art.key)).toEqual(["ziwei", "qimen", "meihua", "astro", "tarot"]);
    expect(reading?.title.length).toBe(120);
  });

  it("exports Markdown with every section", () => {
    const markdown = readingToMarkdown(DEMO_RESULT);
    expect(markdown).toContain("【小吉】");
    expect(markdown).toContain("### 梅花易数");
    expect(markdown).toContain("猫道士寄语");
    expect(markdown).toContain("吉方：东方");
  });
});
