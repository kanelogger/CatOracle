import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

function source(path: string): string {
  return readFileSync(new URL(`../${path}`, import.meta.url), "utf8");
}

describe("the mounted page does not reach a model", () => {
  it("keeps the ask flow on the local example", () => {
    const page = source("src/app/page.tsx");
    const settings = source("src/components/local-settings.tsx");
    const reading = source("src/components/reading-view.tsx");
    for (const file of [page, settings, reading]) {
      expect(file).not.toContain("streamOracle");
      expect(file).not.toContain("testConnection");
      expect(file).not.toContain("/api/oracle");
      expect(file).not.toContain("/api/models");
      expect(file).not.toContain("apiKey");
      expect(file).not.toContain("分享");
    }
    expect(page).toContain("localReading");
    expect(settings).toContain("不收集 API Key");
    expect(source("src/components/ritual-stage.tsx")).toContain("不请求模型");
  });
});
