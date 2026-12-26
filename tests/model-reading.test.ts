import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { DEFAULT_CONFIG } from "../src/lib/client";
import { explain, readVisits, saveVisit, streamVisit, type Visit } from "../src/lib/game";

const config = { ...DEFAULT_CONFIG, name: "我的模型", apiKey: "session-test-not-a-real-key" };
const visit: Visit = {
  id: "model-visit",
  question: "明日面试",
  date: "2026-11-15",
  createdAt: "2026-11-14T17:00:00.000Z",
  outcome: { method: "coins", lines: [7, 8, 7, 7, 8, 8] },
  content: "",
  modelName: config.name,
  isDemo: false,
};

function respond(...rows: ({ content: string } | { error: string } | { done: true })[]) {
  const data = rows.map(row => JSON.stringify(row) + "\n").join("");
  const fetcher = vi.fn<typeof fetch>().mockResolvedValue(new Response(data, {
    headers: { "Content-Type": "application/x-ndjson" },
  }));
  vi.stubGlobal("fetch", fetcher);
  return fetcher;
}

beforeEach(() => {
  const data = new Map<string, string>();
  vi.stubGlobal("window", {
    localStorage: {
      getItem: (key: string) => data.get(key) ?? null,
      setItem: (key: string, value: string) => data.set(key, value),
    },
  });
});
afterEach(() => vi.unstubAllGlobals());

describe("model visit", () => {
  it("uses the selected date, model and cast, then archives only the completed text", async () => {
    const fetcher = respond({ content: "先把例子" }, { content: "讲清楚。" }, { done: true });
    const updates: string[] = [];
    const content = await streamVisit(visit, config, new AbortController().signal, text => updates.push(text));
    expect(updates).toEqual(["先把例子", "先把例子讲清楚。"]);
    expect(content).toBe("先把例子讲清楚。");
    const [path, init] = fetcher.mock.calls[0];
    expect(path).toBe("/api/consult");
    expect(JSON.parse(init?.body as string)).toEqual({
      config: { baseUrl: config.baseUrl, model: config.model, apiKey: config.apiKey },
      question: visit.question,
      date: visit.date,
      outcome: visit.outcome,
    });
    expect(readVisits()).toEqual([]);
    expect(saveVisit({ ...visit, content })).toBe(true);
    expect(readVisits()).toEqual([{ ...visit, content }]);
    expect(window.localStorage.getItem("catoracle.visits.v1")).not.toContain(config.apiKey);
  });

  it("preserves three plain-text paragraphs without parsing the model's words as JSON", async () => {
    const text = "铜钱落稳了。\n\n试着先听清问题。\n\n准备一段面试经历。";
    respond({ content: text }, { done: true });
    const content = await streamVisit(visit, config, new AbortController().signal, vi.fn());
    expect(saveVisit({ ...visit, content })).toBe(true);
    expect(readVisits()[0]).toMatchObject({ content: text, isDemo: false, modelName: config.name });
    expect(readVisits()[0]).not.toHaveProperty("partial");
  });

  it("stops even when more rows are buffered and keeps the received text as a partial visit", async () => {
    const controller = new AbortController();
    respond({ content: "已经收到的部分" }, { content: "停笔之后" }, { done: true });
    const update = vi.fn<(text: string) => void>(() => controller.abort());
    await expect(streamVisit(visit, config, controller.signal, update)).rejects.toMatchObject({ name: "AbortError" });
    expect(update.mock.calls).toEqual([["已经收到的部分"]]);
    const [content] = update.mock.calls[0];
    expect(saveVisit({ ...visit, content, partial: true })).toBe(true);
    expect(readVisits()).toEqual([{ ...visit, content: "已经收到的部分", partial: true }]);
  });

  it("rejects empty failed replies and accepts a separately labeled local fallback", async () => {
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(
      Response.json({ error: "API Key 无效或已失效" }, { status: 401 }),
    ));
    const update = vi.fn();
    await expect(streamVisit(visit, config, new AbortController().signal, update)).rejects.toThrow("API Key 无效");
    expect(update).not.toHaveBeenCalled();
    expect(saveVisit(visit)).toBe(false);
    expect(readVisits()).toEqual([]);
    const fallback = { ...visit, content: explain(visit.question, visit.outcome), modelName: "本地示例", isDemo: true };
    expect(saveVisit(fallback)).toBe(true);
    expect(readVisits()).toEqual([fallback]);
  });

  it("keeps the latest cumulative update if the model reaches its output limit", async () => {
    respond({ content: "第一句。" }, { content: "还没" }, { error: "模型提前停笔，解读可能不完整。" });
    const update = vi.fn<(text: string) => void>();
    await expect(streamVisit(visit, config, new AbortController().signal, update)).rejects.toThrow("不完整");
    expect(update.mock.calls).toEqual([["第一句。"], ["第一句。还没"]]);
    const [content] = update.mock.calls.at(-1)!;
    expect(saveVisit({ ...visit, content, partial: true })).toBe(true);
    expect(readVisits()[0]).toMatchObject({ content: "第一句。还没", partial: true, isDemo: false });
  });
});
