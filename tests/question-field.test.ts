import { describe, expect, it } from "vitest";
import { normalizeQuestion, QUESTION_LIMIT } from "../src/lib/local-session";

describe("free question in a cat invitation", () => {
  it("trims outside whitespace and preserves the player's wording", () => {
    expect(normalizeQuestion("  明天  去哪里？🐾  ")).toEqual({ ok: true, question: "明天  去哪里？🐾" });
  });

  it("counts whole characters at the question limit", () => {
    const question = "猫".repeat(QUESTION_LIMIT - 1) + "🐾";
    expect(normalizeQuestion(question)).toEqual({ ok: true, question });
    expect(normalizeQuestion(question + "？").ok).toBe(false);
  });
});
