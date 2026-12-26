import { afterEach, expect, it, vi } from "vitest";
import { bounds, neutral, posture } from "@/components/game/rig-motion";
import { createSurface } from "@/components/game/rig-render";

// Run the production mesh, projection and software rasteriser with a
// synthetic patch of fur. No browser, device context or GPU is required.
function setup(gpu: boolean) {
  const [, , w, h] = bounds.coins;
  const photo = new Uint8ClampedArray(4 * w * h);
  const fur = new Uint8ClampedArray(photo.length);
  const p = (x: number, y: number) => 4 * (x + y * w);
  for (let y = 216; y < 285; y++) {
    for (let x = 231; x < 275; x++) {
      photo.set([58, 42, 89, 255], p(x, y));
      fur[p(x, y) + 3] = x === 231 ? 112 : 255;
    }
  }
  let lost = false, contexts = 0, checks = 0;
  const simulate = new Proxy({
    isContextLost: () => lost,
    getError: () => 0,
    NO_ERROR: 0,
  }, { get: (target, property) => Reflect.get(target, property) ?? (() => true) });
  vi.stubGlobal("Path2D", class {});
  vi.stubGlobal("OffscreenCanvas", class {
    pixels?: Uint8ClampedArray;
    constructor(public width: number, public height: number) {}
    getContext(kind: string) {
      if (kind === "webgl2") {
        contexts++;
        return gpu ? simulate : null;
      }
      return {
        clearRect() {}, save() {}, restore() {}, translate() {}, fill() {}, stroke() {}, beginPath() {}, ellipse() {}, drawImage() {},
        isPointInPath() { checks++; return false; },
        isPointInStroke() { return false; },
        createImageData: (width: number, height: number) => ({ data: new Uint8ClampedArray(width * height * 4) }),
        getImageData: () => ({ data: fur.slice(), width: this.width, height: this.height }),
        putImageData: (frame: ImageData) => { this.pixels = frame.data; },
      };
    }
    transferToImageBitmap() { return { pixels: this.pixels }; }
  });
  const draw = createSurface("coins", photo);
  return {
    draw: (pose = neutral) => draw(pose, [413, 260, 512, 270]),
    lose: () => { lost = true; },
    counts: () => ({ contexts, checks }),
    rgba: (image: ImageBitmap, x: number, y: number) => {
      const data = (image as unknown as { pixels: Uint8ClampedArray }).pixels;
      return [...data.slice(p(x, y), p(x, y) + 4)];
    },
  };
}

afterEach(() => vi.unstubAllGlobals());

it("keeps opaque, empty and translucent pixels distinct when WebGL is unavailable", () => {
  const { draw, rgba, counts } = setup(false);
  const { image, renderer, attachments } = draw();
  expect(renderer).toBe("software");
  expect(rgba(image, 250, 243)).toEqual([58, 42, 89, 255]);
  expect(rgba(image, 175, 243)).toEqual([0, 0, 0, 0]);
  const edge = rgba(image, 231, 243);
  expect(edge[3]).toBeGreaterThan(112);
  expect(edge[3]).toBeLessThan(255);
  const first = counts();
  expect(draw(posture("coins", "pet", .4, 1)).attachments).not.toEqual(attachments);
  expect(counts()).toEqual(first);
});

it("keeps the same pose and attachment transforms on context loss without retrying a broken context", () => {
  const { draw, lose, counts } = setup(true);
  const pose = posture("coins", "pet", .6, -1);
  const before = draw(pose);
  expect(before.renderer).toBe("webgl2");
  lose();
  const after = draw(pose);
  expect(after.renderer).toBe("software");
  expect(after.attachments).toEqual(before.attachments);
  expect(draw().renderer).toBe("software");
  expect(counts().contexts).toBe(1);
});
