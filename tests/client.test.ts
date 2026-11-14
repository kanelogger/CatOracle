import { afterEach, describe, expect, it, vi } from "vitest";
import { DEMO_DRAW as SAMPLE_DRAW, DEMO_RESULT } from "../src/lib/demo";
import {
  clearHistory,
  DEFAULT_CONFIG,
  loadHistory,
  loadModelConfigs,
  saveHistory,
  saveModelConfigs,
  streamOracle,
  testConnection,
} from "../src/lib/client";
import type { ModelConfig, Reading } from "../src/lib/types";

const config: ModelConfig = {
  ...DEFAULT_CONFIG,
  apiKey: "test-secret-never-persist",
};

function streamResponse(chunks: string[], status = 200) {
  const encoder = new TextEncoder();
  return new Response(
    new ReadableStream<Uint8Array>({
      start(controller) {
        chunks.forEach((chunk) => controller.enqueue(encoder.encode(chunk)));
        controller.close();
      },
    }),
    { status, headers: { "Content-Type": "text/event-stream" } },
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

const reading: Reading = {
  id: "reading-1",
  question: "开始一个新计划？",
  content: "可以先迈一小步。",
  createdAt: "2026-11-10T10:00:00.000Z",
  modelName: "DeepSeek Flash",
};

afterEach(() => vi.unstubAllGlobals());

describe("streamOracle", () => {
  it("joins fragmented CRLF and multiline events, emitting only visible text", async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValue(
        streamResponse([
          ": keepalive\r",
          '\nevent: delta\r\ndata: {"content":"小猫"}\r',
          "\n\r\n",
          'event: delta\ndata: {\ndata: "content":"说喵"}\n\n',
          'event: done\ndata: {"finishReason":"stop"}\n\n',
        ]),
      );
    vi.stubGlobal("fetch", fetchMock);
    const onDelta = vi.fn();
    await expect(
      streamOracle({ draw: SAMPLE_DRAW, question: "你好？", config, onDelta }),
    ).resolves.toEqual({ finishReason: "stop" });
    expect(onDelta.mock.calls.map((call) => call[0]).join("")).toBe("小猫说喵");
    const outgoing = JSON.parse(fetchMock.mock.calls[0][1].body);
    expect(outgoing.draw).toEqual(SAMPLE_DRAW);
    expect(outgoing.config).toEqual({
      baseUrl: config.baseUrl,
      model: config.model,
      apiKey: config.apiKey,
    });
    expect(outgoing.config).not.toHaveProperty("id");
  });

  it("correctly decodes Chinese characters split across UTF-8 chunks", async () => {
    const bytes = new TextEncoder().encode(
      'event: delta\ndata: {"content":"喵"}\n\nevent: done\ndata: {"finishReason":"length"}\n\n',
    );
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue(
        new Response(
          new ReadableStream({
            start(controller) {
              for (const byte of bytes)
                controller.enqueue(new Uint8Array([byte]));
              controller.close();
            },
          }),
          { headers: { "Content-Type": "text/event-stream; charset=utf-8" } },
        ),
      ),
    );
    const onDelta = vi.fn();
    await expect(
      streamOracle({ draw: SAMPLE_DRAW, question: "你好？", config, onDelta }),
    ).resolves.toEqual({ finishReason: "length" });
    expect(onDelta).toHaveBeenCalledWith("喵");
  });

  it("rejects an early EOF instead of reporting partial text as complete", async () => {
    vi.stubGlobal(
      "fetch",
      vi
        .fn()
        .mockResolvedValue(
          streamResponse(['event: delta\ndata: {"content":"还没说完"}\n\n']),
        ),
    );
    const onDelta = vi.fn();
    await expect(
      streamOracle({ draw: SAMPLE_DRAW, question: "你好？", config, onDelta }),
    ).rejects.toThrow("连接提前结束");
    expect(onDelta).toHaveBeenCalledWith("还没说完");
  });

  it("reports stream errors and redacts the API key from returned messages", async () => {
    vi.stubGlobal(
      "fetch",
      vi
        .fn()
        .mockResolvedValue(
          streamResponse([
            `event: error\ndata: ${JSON.stringify({ message: `invalid ${config.apiKey}` })}\n\n`,
          ]),
        ),
    );
    const error = await streamOracle({ draw: SAMPLE_DRAW,
      question: "你好？",
      config,
      onDelta: vi.fn(),
    }).catch((value: Error) => value);
    expect(error).toBeInstanceOf(Error);
    expect((error as Error).message).toContain("已隐藏密钥");
    expect((error as Error).message).not.toContain(config.apiKey);
  });

  it("handles a JSON HTTP error without reading it as SSE", async () => {
    vi.stubGlobal(
      "fetch",
      vi
        .fn()
        .mockResolvedValue(
          Response.json({ error: "余额不足，请充值后重试。" }, { status: 402 }),
        ),
    );
    await expect(
      streamOracle({ draw: SAMPLE_DRAW, question: "你好？", config, onDelta: vi.fn() }),
    ).rejects.toThrow("余额不足");
  });

  it("rejects malformed data, empty answers and a non-SSE success response", async () => {
    for (const response of [
      streamResponse(["event: delta\ndata: not-json\n\n"]),
      streamResponse(['event: done\ndata: {"finishReason":"stop"}\n\n']),
      Response.json({ hello: "wrong endpoint" }),
    ]) {
      vi.stubGlobal("fetch", vi.fn().mockResolvedValue(response));
      await expect(
        streamOracle({ draw: SAMPLE_DRAW, question: "你好？", config, onDelta: vi.fn() }),
      ).rejects.toBeInstanceOf(Error);
    }
  });

  it("passes abort through so the UI can distinguish an intentional stop", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn().mockRejectedValue(new DOMException("aborted", "AbortError")),
    );
    await expect(
      streamOracle({ draw: SAMPLE_DRAW, question: "你好？", config, onDelta: vi.fn() }),
    ).rejects.toHaveProperty("name", "AbortError");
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
    expect(
      saveHistory([{ ...reading, apiKey: config.apiKey } as Reading]),
    ).toBe(true);
    expect(localStorage.values.get("catoracle.history.v1")).not.toContain(
      config.apiKey,
    );
    expect(loadHistory()).toEqual([reading]);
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

  it("keeps the draw and parsed 签文 with history, and upgrades legacy providers", () => {
    const localStorage = fakeStorage();
    vi.stubGlobal("window", { localStorage });
    const full = { ...reading, draw: SAMPLE_DRAW, result: DEMO_RESULT };
    saveHistory([full]);
    expect(loadHistory()).toEqual([full]);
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
    localStorage.values.set(
      "catoracle.history.v1",
      JSON.stringify([null, {}, { ...reading, createdAt: "bad date" }]),
    );
    expect(loadModelConfigs()).toEqual([DEFAULT_CONFIG]);
    expect(loadHistory()).toEqual([]);
    localStorage.values.set(
      "catoracle.models.v1",
      JSON.stringify([
        { ...config, baseUrl: "https://user:password@example.com" },
      ]),
    );
    expect(loadModelConfigs()).toEqual([DEFAULT_CONFIG]);
  });

  it("retains only 20 distinct recent records and can clear them", () => {
    const localStorage = fakeStorage();
    vi.stubGlobal("window", { localStorage });
    saveHistory([
      reading,
      reading,
      ...Array.from({ length: 30 }, (_, index) => ({
        ...reading,
        id: `item-${index}`,
      })),
    ]);
    expect(loadHistory()).toHaveLength(20);
    expect(loadHistory()[0].id).toBe(reading.id);
    expect(clearHistory()).toBe(true);
    expect(loadHistory()).toEqual([]);
  });

  it("keeps a short written date and refuses a slip that cannot be stored", () => {
    const localStorage = fakeStorage();
    vi.stubGlobal("window", { localStorage });
    const dated = { ...reading, date: "明天", draw: SAMPLE_DRAW, result: DEMO_RESULT };
    expect(saveHistory([dated])).toBe(true);
    expect(loadHistory()[0]?.date).toBe("明天");
    expect(loadHistory()[0]?.result?.poem).toEqual(DEMO_RESULT.poem);
    localStorage.values.set("catoracle.history.v1", JSON.stringify([reading]));
    expect(saveHistory([{ ...reading, id: "broken", question: "" }, dated])).toBe(false);
    expect(loadHistory().map((item) => item.id)).toEqual([reading.id]);
    expect(saveHistory([{ ...dated, date: "明天\u0000" }])).toBe(false);
  });

  it("handles denied storage and quota failures", () => {
    vi.stubGlobal("window", {
      get localStorage() {
        throw new DOMException("denied", "SecurityError");
      },
    });
    expect(loadModelConfigs()).toEqual([DEFAULT_CONFIG]);
    expect(loadHistory()).toEqual([]);
    expect(saveHistory([reading])).toBe(false);
    const localStorage = fakeStorage();
    localStorage.setItem.mockImplementation(() => {
      throw new DOMException("full", "QuotaExceededError");
    });
    vi.stubGlobal("window", { localStorage });
    expect(saveModelConfigs([config])).toBe(false);
  });
});
