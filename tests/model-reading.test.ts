import { afterEach, describe, expect, it, vi } from "vitest";
import { DEFAULT_CONFIG, streamOracle } from "../src/lib/client";
import { DEMO_DRAW, DEMO_RESULT } from "../src/lib/demo";
import { modelReading } from "../src/lib/model-reading";
import type { Reading } from "../src/lib/types";

vi.mock("../src/lib/client", async (load) => ({ ...await load<typeof import("../src/lib/client")>(), streamOracle: vi.fn() }));
const stream = vi.mocked(streamOracle);
const config = { ...DEFAULT_CONFIG, name: "我的模型", apiKey: "session-test-not-a-real-key" };
const reading: Reading = { id: "model-reading", question: "明日面试", draw: DEMO_DRAW, content: "", modelName: "旧名称", createdAt: "2026-11-14T17:00:00.000Z" };
afterEach(() => vi.resetAllMocks());

describe("model reading session", () => {
  it("streams the selected model, freezes the Beijing date, and produces a history-safe result", async () => {
    const text = JSON.stringify(DEMO_RESULT);
    stream.mockImplementation(async ({ onDelta }) => { onDelta(text.slice(0, 40)); onDelta(text.slice(40)); return { finishReason: "stop" }; });
    const updates: Reading[] = [];
    const result = await modelReading({ reading, config, signal: new AbortController().signal, onUpdate: (r) => updates.push(r) });
    expect(result.error).toBe("");
    expect(result.reading?.result).toEqual(DEMO_RESULT);
    expect(result.reading?.modelName).toBe(config.name);
    expect(result.reading?.isDemo).toBeUndefined();
    expect(JSON.stringify(result.reading)).not.toContain(config.apiKey);
    expect(updates).toHaveLength(2);
    expect(stream.mock.calls[0][0]).toMatchObject({ config, date: "2026-11-15", draw: DEMO_DRAW });
  });

  it("preserves non-JSON model replies for the raw-text view", async () => {
    stream.mockImplementation(async ({ onDelta }) => { onDelta("先准备好面试材料。"); return { finishReason: "stop" }; });
    const result = await modelReading({ reading, config, signal: new AbortController().signal, onUpdate: vi.fn() });
    expect(result.reading?.content).toBe("先准备好面试材料。");
    expect(result.reading?.result).toBeUndefined();
    expect(result.error).toContain("已保留原文");
  });

  it("keeps received content when the visitor stops writing", async () => {
    const controller = new AbortController();
    stream.mockImplementation(async ({ onDelta }) => { onDelta("已经收到的部分"); controller.abort(); throw new DOMException("stopped", "AbortError"); });
    const result = await modelReading({ reading, config, signal: controller.signal, onUpdate: vi.fn() });
    expect(result.reading).toMatchObject({ content: "已经收到的部分", interrupted: true });
    expect(result.error).toContain("已停笔");
  });

  it("does not save an empty failed reply as a completed reading", async () => {
    stream.mockRejectedValue(new Error("API Key 无效或已失效"));
    const result = await modelReading({ reading, config, signal: new AbortController().signal, onUpdate: vi.fn() });
    expect(result.reading).toBeNull();
    expect(result.error).toContain("API Key 无效");
  });

  it("marks replies that hit the output limit as incomplete", async () => {
    stream.mockImplementation(async ({ onDelta }) => { onDelta(JSON.stringify(DEMO_RESULT)); return { finishReason: "length" }; });
    const result = await modelReading({ reading, config, signal: new AbortController().signal, onUpdate: vi.fn() });
    expect(result.reading?.interrupted).toBe(true);
    expect(result.error).toContain("输出上限");
  });
});
