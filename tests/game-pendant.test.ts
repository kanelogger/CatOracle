import { afterEach, expect, it, vi } from "vitest";
import { pendulum, primePendant, swing } from "@/components/game/pendant";

function drawing() {
  return {
    clearRect: vi.fn(), drawImage: vi.fn(), putImageData: vi.fn(), fill: vi.fn(), clip: vi.fn(), rotate: vi.fn(),
    save() {}, restore() {}, translate() {}, scale() {}, setTransform() {}, fillRect() {},
    createLinearGradient: vi.fn(() => ({ addColorStop() {} })),
    shadows: 0,
    set shadowBlur(blur: number) { if (blur) this.shadows++; },
  };
}

function scene(hasCache = true) {
  const screen = drawing(), scratch = drawing();
  const canvas = { width: 280, height: 208, getContext: () => screen } as unknown as HTMLCanvasElement;
  const image = {} as HTMLImageElement;
  vi.stubGlobal("Path2D", class { ellipse() {} moveTo() {} roundRect() {} rect() {} });
  vi.stubGlobal("document", { createElement: () => ({ getContext: () => hasCache ? scratch : null }) });
  vi.spyOn(performance, "now").mockReturnValue(0);
  const queue = new Map<number, FrameRequestCallback>();
  let id = 0;
  vi.stubGlobal("requestAnimationFrame", (cb: FrameRequestCallback) => {
    queue.set(++id, cb);
    return id;
  });
  vi.stubGlobal("cancelAnimationFrame", (frame: number) => queue.delete(frame));
  function advance(ms: number) {
    const callbacks = [...queue.values()];
    queue.clear();
    callbacks.forEach(cb => cb(ms));
  }
  return { canvas, image, advance, queue, screen, scratch };
}

afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

it("warms the jade from the worker crop without touching the whole portrait on a stroke", () => {
  const { image, canvas, advance, screen, scratch } = scene();
  const tile = { width: 140, height: 104 } as ImageData;
  primePendant(image, tile);
  primePendant(image, tile);
  expect(scratch.putImageData).toHaveBeenCalledTimes(1);
  const stop = swing(canvas, image, -1);
  advance(130);
  expect(screen.drawImage).toHaveBeenCalledTimes(4);
  expect([...screen.drawImage.mock.calls, ...scratch.drawImage.mock.calls].every(args => args[0] !== image)).toBe(true);
  stop?.();
});

it("reuses one crop and shadow across opposite swings while the glint moves with the arc", () => {
  const { canvas, image, advance, queue, screen, scratch } = scene();
  const stop = swing(canvas, image, 1);
  advance(120);
  advance(360);
  expect(screen.rotate.mock.calls[0][0]).toBeCloseTo(pendulum("coins", 0.12));
  expect(screen.rotate.mock.calls[1][0]).toBeCloseTo(pendulum("coins", 0.36));
  expect(screen.createLinearGradient.mock.calls[0]).not.toEqual(screen.createLinearGradient.mock.calls[1]);
  stop?.();
  expect(queue.size).toBe(0);
  swing(canvas, image, -1);
  for (let i = 1; i <= 132; i++) advance(i * 1000 / 60);
  expect(screen.rotate.mock.calls[2][0]).toBeCloseTo(-pendulum("coins", 1 / 60));
  expect(scratch.drawImage.mock.calls.filter(([src]) => src === image)).toEqual([
    [image, 407, 549, 140, 104, 0, 0, 140, 104],
  ]);
  expect(scratch.shadows).toBe(1);
  expect(screen.shadows).toBe(0);
  expect(screen.clip).not.toHaveBeenCalled();
  expect(screen.drawImage.mock.calls.length).toBeGreaterThan(132);
  expect(screen.drawImage.mock.calls.every(([src]) => src !== image)).toBe(true);
  advance(2210);
  expect(queue.size).toBe(0);
});

it("keeps the direct path if scratch canvases cannot be allocated", () => {
  const { canvas, image, advance, screen, queue } = scene(false);
  const stop = swing(canvas, image, -1);
  advance(120);
  expect(screen.rotate.mock.calls[0][0]).toBeCloseTo(-pendulum("coins", 0.12));
  expect(screen.drawImage.mock.calls.map(([src]) => src)).toEqual([image, image]);
  stop?.();
  expect(queue.size).toBe(0);
});
