import type { Method } from "@/lib/game";

// Anchor the reflected light to each source (x, y, flicker period, RGB).
// Use the same phase as the lantern, moon, candle or crystal that lights it.
type Light = [number, number, number, number, number, number];
export const sources: Record<Method | "hall", Light[]> = {
  hall: [
    [36, 553, 1.72, 255, 161, 67],
    [932, 90, 7.9, 145, 211, 255],
    [1629, 406, 3.9, 255, 191, 118],
  ],
  lot: [[216, 150, 2.7, 255, 172, 72]],
  coins: [[79, 749, 1.73, 255, 177, 95]],
  tarot: [[246, 752, 5.45, 168, 179, 255]],
};

// Bake a small light mask once, not on every frame. The direction follows the
// source vector. A luminance key keeps pupils, gaps in the fur and deep folds dark.
export function reflectedLight(
  canvas: HTMLCanvasElement | OffscreenCanvas,
  image: HTMLImageElement | ImageBitmap,
  x: number,
  y: number,
  light: Light,
) {
  const size = 240;
  const [sx, sy, , red, green, blue] = light;
  const distance = Math.hypot(sx - x, sy - y);
  const ctx = canvas.getContext("2d", { willReadFrequently: true });
  if (!ctx) throw new Error("Cannot prepare reflected light");
  canvas.width = canvas.height = size;
  ctx.drawImage(image, x - size, y - size, size * 2, size * 2, 0, 0, size, size);
  const pixels = ctx.getImageData(0, 0, size, size);
  const p = pixels.data;
  for (let j = 0; j < size; j++) {
    const v = (2 * j) / size - 1;
    for (let i = 0; i < size; i++) {
      const u = (2 * i) / size - 1;
      const k = (j * size + i) * 4;
      const luma = (p[k] + 2 * p[k + 1] + p[k + 2]) / 1020;
      const facing = (u * (sx - x) + v * (sy - y)) / distance;
      const incidence = Math.max(0, 0.26 + facing) * Math.max(0, 1 - u * u - v * v);
      // The hall moon is behind the black cat. Reflect that light along the
      // lit strands on the ears, leaving the front of the face in shadow.
      const rim = light === sources.hall[1] ? Math.min(1, (u * u + v * v) * luma * 5) : 1;
      p[k + 3] = 182 * incidence * rim * Math.min(1, luma * 3.2) * (1 - luma * 0.54);
      p[k] = red;
      p[k + 1] = green;
      p[k + 2] = blue;
    }
  }
  return pixels;
}
