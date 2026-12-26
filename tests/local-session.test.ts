import { describe, expect, it } from "vitest";
import {
  EMPTY_QUESTION_MESSAGE,
  historyNotice,
  normalizeModelDateInput,
  normalizeQuestion,
  SAVE_FAILURE_MESSAGE,
} from "../src/lib/local-session";

describe("local example session", () => {
  it("validates model dates before beginning the ritual", () => {
    expect(normalizeModelDateInput("")).toEqual({ ok: true });
    expect(normalizeModelDateInput(" 2026-11-15 ")).toEqual({ ok: true, date: "2026-11-15" });
    expect(normalizeModelDateInput("明天").ok).toBe(false);
    expect(normalizeModelDateInput("2026-02-30").ok).toBe(false);
    expect(normalizeModelDateInput("2026-13-01").ok).toBe(false);
  });
  it("rejects an empty question and keeps a typed date", () => {
    expect(normalizeQuestion("   ")).toEqual({ ok: false, error: EMPTY_QUESTION_MESSAGE });
    expect(normalizeQuestion("  明日面试  ")).toEqual({ ok: true, question: "明日面试" });
    expect(normalizeModelDateInput("   ")).toEqual({ ok: true });
    expect(normalizeModelDateInput(" 2026-11-19 ")).toEqual({ ok: true, date: "2026-11-19" });
    expect(normalizeModelDateInput("明天")).toEqual({ ok: false, error: expect.any(String) });
    expect(normalizeModelDateInput("x".repeat(81)).ok).toBe(false);
    expect(normalizeModelDateInput("明\u0000天").ok).toBe(false);
  });

  it("does not announce a save when the browser kept the slip, and does not claim success when it did not", () => {
    expect(historyNotice(true)).toBe("");
    expect(historyNotice(false)).toBe(SAVE_FAILURE_MESSAGE);
    expect(historyNotice(true)).not.toContain("已保存");
    expect(historyNotice(false)).not.toContain("已保存");
  });
});
