import { describe, expect, it } from "vitest";
import { POST as modelPost } from "../src/app/api/models/test/route";
import { POST as oraclePost } from "../src/app/api/oracle/route";
import { LOCAL_EXAMPLE_ERROR } from "../src/lib/server/local-example";

describe("model routes stay closed", () => {
  it("refuses oracle and model-list posts without echoing a key", async () => {
    for (const respond of [oraclePost, modelPost]) {
      const response = respond();
      expect(response.status).toBe(410);
      const body = await response.json();
      expect(body).toEqual({ error: LOCAL_EXAMPLE_ERROR });
      expect(JSON.stringify(body)).not.toContain("sk-");
      expect(response.headers.get("cache-control")).toBe("no-store");
    }
  });
});
