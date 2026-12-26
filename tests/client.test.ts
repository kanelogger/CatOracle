import { afterEach, describe, expect, it, vi } from "vitest";
import { DEFAULT_CONFIG, loadModelConfigs, saveModelConfigs, testConnection } from "../src/lib/client";
import { readVisits, saveVisit, streamVisit, type Visit } from "../src/lib/game";
import type { ModelConfig } from "../src/lib/types";

const config: ModelConfig = {
  ...DEFAULT_CONFIG,
  apiKey: "test-secret-never-persist",
};

const visitsKey = "catoracle.visits.v1";
const visit: Visit = {
  id: "visit-1",
  question: "开始一个新计划？",
  outcome: { method: "tarot", index: 0, reversed: true },
  content: "可以先迈一小步。",
  createdAt: "2026-11-10T10:00:00.000Z",
  modelName: "DeepSeek Flash",
  isDemo: false,
};

function streamResponse(chunks: (string | Uint8Array)[]) {
  const encoder = new TextEncoder();
  return new Response(
    new ReadableStream<Uint8Array>({
      start(controller) {
        for (const chunk of chunks) controller.enqueue(typeof chunk === "string" ? encoder.encode(chunk) : chunk);
        controller.close();
      },
    }),
    { headers: { "Content-Type": "application/x-ndjson; charset=utf-8" } },
  );
}

function fakeStorage() {
  const values = new Map<string, string>();
  return {
    getItem: vi.fn((key: string) => values.get(key) ?? null),
    setItem: vi.fn((key: string, value: string) => {
      values.set(key, value);
    }),
    removeItem: vi.fn((key: string) => {
      values.delete(key);
    }),
    values,
  };
}

afterEach(() => vi.unstubAllGlobals());

describe("streamVisit", () => {
  it("joins fragmented CRLF records and reports cumulative visible text", async () => {
    const fetchMock = vi.fn<typeof fetch>().mockResolvedValue(streamResponse([
      '{"con',
      'tent":"小猫"}\r',
      '\n{"content":"说喵\\n',
      '\\n下一段。"}\n{"done":true}\n',
    ]));
    vi.stubGlobal("fetch", fetchMock);
    const onText = vi.fn();
    const controller = new AbortController();
    await expect(streamVisit(visit, config, controller.signal, onText)).resolves.toBe("小猫说喵\n\n下一段。");
    expect(onText.mock.calls).toEqual([["小猫"], ["小猫说喵\n\n下一段。"]]);
    const [url, init] = fetchMock.mock.calls[0];
    expect(url).toBe("/api/consult");
    expect(init?.signal).toBe(controller.signal);
    expect(JSON.parse(init?.body as string)).toEqual({
      outcome: visit.outcome,
      question: visit.question,
      config: { baseUrl: config.baseUrl, model: config.model, apiKey: config.apiKey },
    });
  });

  it("decodes Chinese characters split across single-byte transport chunks", async () => {
    const bytes = new TextEncoder().encode('{"content":"喵🐾"}\n{"done":true}\n');
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(streamResponse(Array.from(bytes, byte => Uint8Array.of(byte)))));
    const onText = vi.fn();
    await expect(streamVisit(visit, config, new AbortController().signal, onText)).resolves.toBe("喵🐾");
    expect(onText.mock.calls).toEqual([["喵🐾"]]);
  });

  it("rejects an early EOF instead of reporting partial text as complete", async () => {
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(streamResponse(['{"content":"还没说完"}\n'])));
    const onText = vi.fn();
    await expect(streamVisit(visit, config, new AbortController().signal, onText)).rejects.toThrow("解读提前结束");
    expect(onText).toHaveBeenCalledWith("还没说完");
  });

  it.each(["stream", "http"])("hides the API key in %s errors", async kind => {
    const problem = { error: "invalid " + config.apiKey };
    const response = kind === "stream"
      ? streamResponse([JSON.stringify(problem) + "\n"])
      : Response.json(problem, { status: 401 });
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(response));
    const onText = vi.fn();
    await expect(streamVisit(visit, config, new AbortController().signal, onText))
      .rejects.toThrow("猫咪没有收到解读，请稍后再试。");
    expect(onText).not.toHaveBeenCalled();
  });

  it("rejects a credential echoed across separate text records", async () => {
    const chunks = [config.apiKey.slice(0, 6), config.apiKey.slice(6)]
      .map(content => JSON.stringify({ content }) + "\n");
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(streamResponse([...chunks, '{"done":true}\n'])));
    const onText = vi.fn();
    await expect(streamVisit(visit, config, new AbortController().signal, onText)).rejects.toThrow();
    expect(JSON.stringify(onText.mock.calls)).not.toContain(config.apiKey);
  });

  it("handles a JSON HTTP error before reading the stream", async () => {
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(
      Response.json({ error: "余额不足，请充值后重试。" }, { status: 402 }),
    ));
    await expect(streamVisit(visit, config, new AbortController().signal, vi.fn())).rejects.toThrow("余额不足");
  });

  it("rejects malformed data, empty answers and unexpected response bodies", async () => {
    for (const response of [
      streamResponse(["not-json\n"]),
      streamResponse(['{"done":true}\n']),
      streamResponse(['{"content":"   "}\n{"done":true}\n']),
      streamResponse(['{"content":123}\n']),
      Response.json({ hello: "wrong endpoint" }),
    ]) {
      vi.stubGlobal("fetch", vi.fn().mockResolvedValue(response));
      await expect(streamVisit(visit, config, new AbortController().signal, vi.fn())).rejects.toBeInstanceOf(Error);
    }
  });

  it("passes abort through so the UI can distinguish an intentional stop", async () => {
    const controller = new AbortController();
    const fetchMock = vi.fn<typeof fetch>().mockImplementation(async (_, init) => {
      controller.abort();
      init?.signal?.throwIfAborted();
      throw new Error("missing abort signal");
    });
    vi.stubGlobal("fetch", fetchMock);
    await expect(streamVisit(visit, config, controller.signal, vi.fn())).rejects.toHaveProperty("name", "AbortError");
    expect(fetchMock.mock.calls[0][1]?.signal).toBe(controller.signal);
  });
});

describe("model connection", () => {
  it("uses the same-origin test endpoint and validates the response", async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValue(
        Response.json({
          ok: true,
          modelFound: true,
          message: "连接成功",
          models: ["deepseek-flash", null],
        }),
      );
    vi.stubGlobal("fetch", fetchMock);
    await expect(testConnection(config)).resolves.toEqual({
      ok: true,
      modelFound: true,
      message: "连接成功",
      models: ["deepseek-flash"],
    });
    expect(fetchMock.mock.calls[0][0]).toBe("/api/models/test");
  });
});

describe("local persistence", () => {
  it("never stores or restores keys or unknown properties", () => {
    const localStorage = fakeStorage();
    vi.stubGlobal("window", { localStorage });
    expect(
      saveModelConfigs([{ ...config, secret: "also-secret" } as ModelConfig]),
    ).toBe(true);
    const serialized = localStorage.values.get("catoracle.models.v1")!;
    expect(serialized).not.toContain(config.apiKey);
    expect(serialized).not.toContain("apiKey");
    expect(serialized).not.toContain("also-secret");
    expect(loadModelConfigs()[0].apiKey).toBe("");
    localStorage.values.set(
      "catoracle.models.v1",
      JSON.stringify([{ ...config, stolen: true }]),
    );
    expect(loadModelConfigs()).toEqual([{ ...config, apiKey: "" }]);
    expect(saveVisit({ ...visit, apiKey: config.apiKey } as Visit)).toBe(true);
    expect(localStorage.values.get(visitsKey)).not.toContain(config.apiKey);
    expect(readVisits()).toEqual([visit]);
  });

  it("remembers a key only for configs that opt in, and forgets it when turned off", () => {
    const localStorage = fakeStorage();
    vi.stubGlobal("window", { localStorage });
    const other = { ...config, id: "other", apiKey: "other-secret" };
    saveModelConfigs([{ ...config, rememberKey: true }, other]);
    expect(localStorage.values.get("catoracle.models.v1")).not.toContain(config.apiKey);
    expect(localStorage.values.get("catoracle.keys.v1")).toContain(config.apiKey);
    expect(localStorage.values.get("catoracle.keys.v1")).not.toContain("other-secret");
    const [remembered, forgotten] = loadModelConfigs();
    expect(remembered).toMatchObject({ apiKey: config.apiKey, rememberKey: true });
    expect(forgotten.apiKey).toBe("");
    saveModelConfigs([{ ...config, rememberKey: false }]);
    expect(localStorage.values.has("catoracle.keys.v1")).toBe(false);
  });

  it("keeps the chosen result with the visit and upgrades legacy providers", () => {
    const localStorage = fakeStorage();
    vi.stubGlobal("window", { localStorage });
    const full: Visit = { ...visit, outcome: { method: "coins", lines: [6, 7, 8, 9, 7, 7] } };
    expect(saveVisit(full)).toBe(true);
    expect(readVisits()).toEqual([full]);
    localStorage.values.set(
      "catoracle.models.v1",
      JSON.stringify([{ ...config, provider: "compatible" }]),
    );
    expect(loadModelConfigs()[0].provider).toBe("custom");
  });

  it("ignores corrupt and invalid storage records without breaking startup", () => {
    const localStorage = fakeStorage();
    vi.stubGlobal("window", { localStorage });
    localStorage.values.set("catoracle.models.v1", "{malformed");
    localStorage.values.set(visitsKey, "{malformed");
    expect(loadModelConfigs()).toEqual([DEFAULT_CONFIG]);
    expect(readVisits()).toEqual([]);
    localStorage.values.set(visitsKey, JSON.stringify([
      null, {}, { ...visit, createdAt: "bad date" }, { ...visit, outcome: { method: "lot", number: 999 } },
    ]));
    expect(readVisits()).toEqual([]);
    localStorage.values.set(
      "catoracle.models.v1",
      JSON.stringify([{ ...config, baseUrl: "https://user:password@example.com" }]),
    );
    expect(loadModelConfigs()).toEqual([DEFAULT_CONFIG]);
  });

  it("retains the 20 latest distinct visits and replaces a repeated id", () => {
    const localStorage = fakeStorage();
    vi.stubGlobal("window", { localStorage });
    for (let i = 0; i < 30; i++) expect(saveVisit({ ...visit, id: "item-" + i })).toBe(true);
    const changed = { ...visit, id: "item-15", content: "补全的解读。" };
    expect(saveVisit(changed)).toBe(true);
    const entries = readVisits();
    expect(entries).toHaveLength(20);
    expect(entries[0]).toEqual(changed);
    expect(new Set(entries.map(v => v.id)).size).toBe(20);
    expect(entries.at(-1)?.id).toBe("item-10");
    localStorage.removeItem(visitsKey);
    expect(readVisits()).toEqual([]);
  });

  it.each(["2028-02-29", "明天"])("keeps the stored date %s and rejects invalid updates", date => {
    const localStorage = fakeStorage();
    vi.stubGlobal("window", { localStorage });
    const dated = { ...visit, date };
    expect(saveVisit(dated)).toBe(true);
    expect(readVisits()).toEqual([dated]);
    expect(saveVisit({ ...dated, id: "broken", question: "" })).toBe(false);
    expect(saveVisit({ ...dated, date: "明天\u0000" })).toBe(false);
    expect(readVisits()).toEqual([dated]);
  });

  it("handles denied storage and quota failures", () => {
    vi.stubGlobal("window", {
      get localStorage() {
        throw new DOMException("denied", "SecurityError");
      },
    });
    expect(loadModelConfigs()).toEqual([DEFAULT_CONFIG]);
    expect(readVisits()).toEqual([]);
    expect(saveVisit(visit)).toBe(false);
    const localStorage = fakeStorage();
    localStorage.setItem.mockImplementation(() => {
      throw new DOMException("full", "QuotaExceededError");
    });
    vi.stubGlobal("window", { localStorage });
    expect(saveModelConfigs([config])).toBe(false);
    expect(saveVisit(visit)).toBe(false);
  });
});
