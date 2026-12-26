import { afterEach, describe, expect, it, vi } from "vitest";
import { POST as modelPost } from "../src/app/api/models/test/route";
import { POST as consultPost } from "../src/app/api/consult/route";
import { DEFAULT_CONFIG } from "../src/lib/client";

const config = { ...DEFAULT_CONFIG, apiKey: "route-test-not-a-real-key" };
const request = (path: string, body: unknown, headers: Record<string, string> = {}) => new Request("https://cats.example/api/" + path, {
  method: "POST", headers: { "content-type": "application/json", ...headers }, body: JSON.stringify(body),
});
afterEach(() => vi.unstubAllGlobals());

describe("mounted model routes", () => {
  it("validates requests before making an upstream request", async () => {
    const upstream = vi.fn();
    vi.stubGlobal("fetch", upstream);
    for (const [path, respond] of [["consult", consultPost], ["models/test", modelPost]] as const) {
      const response = await respond(request(path, {}));
      expect(response.status).toBe(400);
      expect(response.headers.get("cache-control")).toBe("no-store");
    }
    expect(upstream).not.toHaveBeenCalled();
  });

  it("returns the provider model list through the mounted route", async () => {
    const upstream = vi.fn().mockResolvedValue(Response.json({ data: [{ id: config.model }] }));
    vi.stubGlobal("fetch", upstream);
    const response = await modelPost(request("models/test", { config }));
    expect(response.status).toBe(200);
    expect(await response.json()).toMatchObject({ ok: true, modelFound: true, models: [config.model] });
    expect(String(upstream.mock.calls[0][0])).toBe("https://api.deepseek.com/models");
  });

  it("forwards and streams a completion through the mounted route", async () => {
    const data = 'data: {"choices":[{"delta":{"content":"真实解读"},"finish_reason":null}]}\n\ndata: {"choices":[{"delta":{},"finish_reason":"stop"}]}\n\ndata: [DONE]\n\n';
    const upstream = vi.fn().mockResolvedValue(new Response(data, { headers: { "content-type": "text/event-stream" } }));
    vi.stubGlobal("fetch", upstream);
    const outcome = { method: "coins", lines: [7, 8, 7, 8, 7, 8] };
    const response = await consultPost(request("consult", { question: "明日面试", date: "2026-11-15", outcome, config }));
    expect(response.status).toBe(200);
    expect(response.headers.get("content-type")).toContain("application/x-ndjson");
    const body = await response.text();
    expect(body.trim().split("\n").map(row => JSON.parse(row))).toEqual([{ content: "真实解读" }, { done: true }]);
    expect(body).not.toContain(config.apiKey);
    const sent = JSON.parse(upstream.mock.calls[0][1].body);
    expect(sent.stream).toBe(true);
    expect(sent.messages[0].content).toContain("水火既济");
    expect(JSON.parse(sent.messages[1].content)).toEqual({ question: "明日面试", date: "2026-11-15" });
  });

  it("rejects cross-origin requests and untrusted hosts without forwarding keys", async () => {
    const upstream = vi.fn();
    vi.stubGlobal("fetch", upstream);
    const crossOrigin = await modelPost(request("models/test", { config }, { origin: "https://other.test" }));
    expect(crossOrigin.status).toBe(403);
    const untrusted = await modelPost(request("models/test", { config: { ...config, baseUrl: "https://untrusted.test" } }));
    expect(untrusted.status).toBe(400);
    expect(upstream).not.toHaveBeenCalled();
  });

  it("does not echo the key or upstream error body", async () => {
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(new Response(config.apiKey, { status: 401 })));
    const response = await modelPost(request("models/test", { config }));
    expect(response.status).toBe(401);
    expect(await response.text()).not.toContain(config.apiKey);
  });
});
