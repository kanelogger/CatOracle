import { afterEach, expect, it, vi } from "vitest";

async function stage(withWorker: boolean) {
  vi.resetModules();
  const { hallLayers } = await import("../src/components/game/hall-layers");
  const photos: string[] = [];
  const workers: Baker[] = [];
  const bitmap = vi.fn(async () => ({ close: vi.fn() }));
  class Baker {
    terminate = vi.fn();
    postMessage = vi.fn();
    onmessage!: (event: { data: unknown }) => void;
    constructor() { workers.push(this); }
  }
  vi.stubGlobal("Image", class {
    naturalWidth = 1672;
    naturalHeight = 941;
    currentSrc = "";
    onload!: () => void;
    async decode() {}
    set src(url: string) {
      this.currentSrc = url;
      photos.push(url);
      queueMicrotask(this.onload);
    }
  });
  vi.stubGlobal("window", globalThis);
  vi.stubGlobal("Worker", withWorker ? Baker : undefined);
  vi.stubGlobal("OffscreenCanvas", class {});
  vi.stubGlobal("createImageBitmap", bitmap);
  return { photos, workers, bitmap, hallLayers };
}

afterEach(() => vi.unstubAllGlobals());

it("uses local materials when background preparation is unavailable", async () => {
  const { bitmap, hallLayers } = await stage(false);
  const seat = hallLayers(1);
  expect(await seat.ready).toBe(true);
  expect(await seat.get()).toBeUndefined();
  expect(bitmap).not.toHaveBeenCalled();
  seat.release();
});

it("falls back before touching the photo if starting the worker throws", async () => {
  const { hallLayers, bitmap } = await stage(true);
  vi.stubGlobal("Worker", class {
    constructor() { throw new Error("Worker unavailable"); }
  });
  const seat = hallLayers(0);
  expect(await seat.get()).toBeUndefined();
  expect(bitmap).not.toHaveBeenCalled();
  seat.release();
});

it("takes a single snapshot on cache miss and closes it if the player has left", async () => {
  const { photos, workers, bitmap, hallLayers } = await stage(true);
  const seat = hallLayers(1);
  await seat.ready;
  workers[0].onmessage({ data: "snapshot" });
  seat.release();
  expect(await seat.get()).toBeUndefined();
  expect(bitmap).toHaveBeenCalledOnce();
  expect((await bitmap.mock.results[0].value).close).toHaveBeenCalledOnce();
  expect(photos).toEqual(["/art/pavilion/hall.webp"]);
});

it("cancels an unfinished bake only when the last seat leaves", async () => {
  const { workers, hallLayers } = await stage(true);
  const a = hallLayers(0), b = hallLayers(1);
  await a.ready;
  await Promise.resolve();
  a.release();
  expect(workers[0].terminate).not.toHaveBeenCalled();
  b.release();
  expect(workers[0].terminate).toHaveBeenCalledOnce();
  expect(await b.get()).toBeUndefined();
});

it("shares one decoded photograph and one worker, then reuses all three finished layers", async () => {
  const { photos, workers, bitmap, hallLayers } = await stage(true);
  const seats = [0, 1, 2].map(hallLayers);
  await Promise.all(seats.map(seat => seat.ready));
  const result = seats.map((_, i) => ({
    lids: [{ width: 101 + i }, { width: 102 + i }], reflection: { width: 240 }, material: "local",
  }));
  workers[0].onmessage({ data: result });
  for (const [index, seat] of seats.entries()) {
    const layers = await seat.get();
    expect(layers).toEqual(result[index]);
    seat.remember(layers!);
    seat.release();
  }
  expect(workers[0].terminate).toHaveBeenCalledOnce();
  const next = hallLayers(2);
  expect(await next.get()).toEqual(result[2]);
  next.release();
  expect(photos).toEqual(["/art/pavilion/hall.webp"]);
  expect(bitmap).not.toHaveBeenCalled();
  expect(workers[0].postMessage).toHaveBeenCalledExactlyOnceWith("/art/pavilion/hall.webp");
  expect(workers).toHaveLength(1);
});
