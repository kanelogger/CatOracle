import { describe, expect, it } from "vitest";
import { DEMO_DRAW } from "../src/lib/demo";
import {
  EMPTY_QUESTION_MESSAGE,
  historyNotice,
  localReading,
  normalizeDateInput,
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
    expect(normalizeDateInput("   ")).toEqual({ ok: true });
    expect(normalizeDateInput(" 2026-11-19 ")).toEqual({ ok: true, date: "2026-11-19" });
    expect(normalizeDateInput("明天")).toEqual({ ok: true, date: "明天" });
    expect(normalizeDateInput("x".repeat(81)).ok).toBe(false);
    expect(normalizeDateInput("明\u0000天").ok).toBe(false);
  });

  it("does not announce a save when the browser kept the slip, and does not claim success when it did not", () => {
    expect(historyNotice(true)).toBe("");
    expect(historyNotice(false)).toBe(SAVE_FAILURE_MESSAGE);
    expect(historyNotice(true)).not.toContain("已保存");
    expect(historyNotice(false)).not.toContain("已保存");
  });

  it("builds a demo slip from the draw and marks it as not a model call", () => {
    const reading = localReading({
      id: "local-1",
      question: "明日面试",
      date: "2026-11-19",
      draw: DEMO_DRAW,
      createdAt: "2026-11-14T01:00:00.000Z",
    });
    expect(reading.isDemo).toBe(true);
    expect(reading.modelName).toBe("demo v0.5");
    expect(reading.result?.poem).toEqual(
      localReading({
        id: "local-2",
        question: "明日面试",
        date: "2026-11-19",
        draw: DEMO_DRAW,
        createdAt: "2026-11-14T01:00:00.000Z",
      }).result?.poem,
    );
    expect(JSON.parse(reading.content).title).toBe(reading.result?.title);
  });
});
