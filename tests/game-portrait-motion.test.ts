import { afterEach, expect, it, vi } from "vitest";
import { portraitMotion } from "@/components/game/portrait-motion";
import { posture } from "@/components/game/rig-motion";

afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

it("preserves the first stroke through startup and only reports gestures after their frame lands", () => {
  const now = vi.spyOn(performance, "now").mockReturnValue(0);
  vi.stubGlobal("window", { Worker: true, OffscreenCanvas: true, createImageBitmap: true });
  vi.stubGlobal("document", { hidden: false, addEventListener() {}, removeEventListener() {} });
  vi.stubGlobal("fetch", () => new Promise(() => {}));
  const raf = vi.fn(() => 1);
  vi.stubGlobal("requestAnimationFrame", raf);
  vi.stubGlobal("cancelAnimationFrame", vi.fn());
  const post = vi.fn(), terminate = vi.fn();
  let send!: (data: object) => void;
  vi.stubGlobal("Worker", class {
    postMessage = post;
    terminate = terminate;
    onmessage?: (event: { data: object }) => void;
    constructor() { send = data => this.onmessage?.({ data }); }
  });
  const panel = {
    getContext: () => ({ clearRect() {}, drawImage() {} }),
    dataset: { body: "loading" }, style: {},
  };
  const holder = { querySelector: () => panel, querySelectorAll: () => [] } as unknown as HTMLElement;
  const rig = portraitMotion(holder, {} as HTMLImageElement, "lot", {
    x: 500, y: 300, onLayers() {}, fallback() {},
  })!;
  now.mockReturnValue(10);
  rig.pet(-1);
  expect(post).not.toHaveBeenCalled();
  now.mockReturnValue(500);
  send({ ready: true });
  expect(post).toHaveBeenCalledWith({ pose: { ...posture("lot", "pet", .05, -1), aperture: 0 } });
  expect(panel.dataset.body).toBe("loading");
  expect(raf).not.toHaveBeenCalled();
  rig.speak(.6);
  expect(post).toHaveBeenCalledTimes(1);
  const close = vi.fn();
  send({ image: { close }, attachments: [], renderer: "webgl2" });
  expect(close).toHaveBeenCalledOnce();
  expect(panel.dataset).toEqual({ body: "pet", renderer: "webgl2" });
  expect(raf).toHaveBeenCalledOnce();
  rig.stop();
  expect(terminate).toHaveBeenCalledOnce();
});
