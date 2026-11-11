import { afterEach, describe, expect, it, vi } from "vitest";
import { PROVIDER_PRESETS, presetForBaseUrl } from "../src/lib/providers";
import { ApiError } from "../src/lib/server/contracts";
import { trustedModelHosts } from "../src/lib/server/providers";
import { parseBaseUrl } from "../src/lib/server/security";

afterEach(() => vi.unstubAllEnvs());

describe("provider presets", () => {
  it("uses HTTPS base URLs without the endpoint suffix", () => {
    for (const preset of PROVIDER_PRESETS) {
      const url = new URL(preset.baseUrl);
      expect(url.protocol).toBe("https:");
      expect(preset.baseUrl).not.toMatch(/chat\/completions|\/$/);
    }
    expect(new Set(PROVIDER_PRESETS.map((preset) => preset.id)).size).toBe(PROVIDER_PRESETS.length);
  });

  it("keeps DeepSeek as the documented default", () => {
    expect(PROVIDER_PRESETS[0]).toMatchObject({
      id: "deepseek",
      baseUrl: "https://api.deepseek.com",
      suggestedModels: ["deepseek-flash", "deepseek-v4-pro"],
      pricingUrl: "https://api-docs.deepseek.com/zh-cn/quick_start/pricing",
    });
  });

  it("matches presets by hostname, not by a client label", () => {
    expect(presetForBaseUrl("https://api.deepseek.com/v1")?.id).toBe("deepseek");
    expect(presetForBaseUrl("https://llm.example.com/v1")).toBeUndefined();
  });
});

describe("trusted hosts", () => {
  it("derives the allowlist from presets", () => {
    const hosts = trustedModelHosts("");
    expect(hosts).toContain("api.deepseek.com");
    expect(hosts).toContain("open.bigmodel.cn");
    expect(hosts).toHaveLength(PROVIDER_PRESETS.length);
  });

  it("merges exact deployer hosts and ignores malformed entries", () => {
    const hosts = trustedModelHosts(" LLM.Example.com, *.evil.example, 127.0.0.1, https://x.example ,gateway.example.org");
    expect(hosts).toContain("llm.example.com");
    expect(hosts).toContain("gateway.example.org");
    expect(hosts.some((host) => host.includes("evil") || host.includes("127") || host.includes("x.example"))).toBe(false);
  });

  it("lets EXTRA_MODEL_HOSTS open a gateway for the proxy", () => {
    expect(() => parseBaseUrl("https://llm.example.com/v1")).toThrow(ApiError);
    vi.stubEnv("EXTRA_MODEL_HOSTS", "llm.example.com");
    expect(parseBaseUrl("https://llm.example.com/v1").hostname).toBe("llm.example.com");
  });
});
