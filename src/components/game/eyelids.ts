import type { Method } from "@/lib/game";
import type { Lid } from "./gaze";

// In each eye the upper and lower contours are measured at regular intervals
// across the original image. The two lids sit in front of the rotating eyes.
export const portraits: Record<Method | "hall", [Lid, Lid][]> = {
  hall: [
    [
      [318, 39, [341, 338, 337, 338, 341, 347, 360], [341, 356, 361, 364, 364, 363, 360]],
      [403, 40, [368, 354, 348, 345, 345, 346, 350], [368, 368, 371, 371, 369, 362, 350]],
    ],
    [
      [787, 37, [352, 348, 347, 350, 353, 359, 372], [352, 367, 373, 375, 375, 373, 372]],
      [867, 37, [372, 359, 353, 349, 347, 347, 351], [372, 373, 375, 374, 372, 365, 351]],
    ],
    [
      [1297, 36, [375, 372, 371, 372, 375, 381, 393], [375, 389, 394, 397, 397, 395, 393]],
      [1374, 35, [393, 379, 374, 371, 370, 371, 373], [393, 394, 396, 396, 393, 388, 373]],
    ],
  ],
  lot: [
    [
      [444, 50, [268, 266, 265, 265, 269, 275, 284, 305], [268, 290, 299, 303, 305, 306, 306, 305]],
      [555, 57, [325, 309, 305, 302, 300, 300, 302, 306, 313], [325, 326, 331, 334, 335, 334, 330, 324, 313]],
    ],
  ],
  coins: [
    [
      [379, 53, [265, 260, 259, 260, 264, 270, 278, 296], [265, 285, 292, 296, 297, 297, 295, 296]],
      [492, 52, [295, 277, 269, 264, 260, 258, 258, 264], [295, 294, 296, 295, 293, 288, 281, 264]],
    ],
  ],
  tarot: [
    [
      [420, 49, [305, 303, 302, 301, 303, 307, 313, 331], [305, 322, 328, 332, 334, 333, 330, 331]],
      [524, 44, [330, 313, 306, 303, 300, 299, 300, 303], [330, 329, 332, 333, 331, 327, 320, 303]],
    ],
  ],
};

export const blinkSteps = 16;
const margin = 9;
const clamp = (n: number) => Math.min(1, Math.max(0, n));

// Each small piece of fur has the same physical texel spacing as its host.
// The two creases are measured independently, left to right, in the portrait.
const textures = {
  lot: {
    x: 424,
    y: 246,
    curves: [
      [274, 280, 285, 290, 295, 299, 303, 307],
      [330, 325, 324, 324, 324, 323, 322, 321, 320],
    ],
  },
  coins: {
    x: 358,
    y: 236,
    curves: [
      [273, 277, 281, 284, 285, 286, 288, 295],
      [295, 288, 286, 284, 282, 278, 275, 270],
    ],
  },
  tarot: {
    x: 398,
    y: 280,
    curves: [
      [320, 324, 327, 329, 330, 330, 332, 336],
      [335, 331, 329, 328, 327, 325, 322, 319],
    ],
  },
} as const;

export function lidBounds([x, width, top, bottom]: Lid) {
  const y = Math.min(...top) - margin;
  return { x: x - margin, y, width: width + 2 * margin, height: Math.max(...bottom) + margin + 1 - y };
}

function contour(ys: readonly number[], u: number) {
  const t = u * (ys.length - 1);
  const i = Math.floor(t);
  return ys[i] + ((ys[i + 1] ?? ys[i]) - ys[i]) * (t - i);
}

export function lidArc(lid: Lid, u: number) {
  const [, width, top, bottom] = lid;
  const a = contour(top, u);
  const b = contour(bottom, u);
  // The closed lid joins the two canthi in one arc. Following the average
  // of the open rims all the way into the corners produced a hooked line.
  const chord = top[0] + (top[top.length - 1] - top[0]) * u;
  const crease = chord + Math.sin(Math.PI * u) * width * 0.086;
  return { a, b, join: Math.max(a, Math.min(b, crease)) };
}

// Mask in normal distance to the eye perimeter, including near-vertical
// sections at the outer corner. The thin dark rim should disappear with
// the open eye rather than staying as a second crescent below the lid.
function feather(lid: Lid, i: number) {
  const w = lid[1];
  let upper = Infinity,
    lower = -Infinity;
  for (let k = Math.max(0, i - margin); k <= Math.min(w - 1, i + margin); k++) {
    const dy = Math.sqrt(margin * margin - (i - k) ** 2);
    const { a, b } = lidArc(lid, (k + 0.5) / w);
    upper = Math.min(upper, a - dy);
    lower = Math.max(lower, b + dy);
  }
  return { upper, lower };
}

/** Bake tiny strips from local brow and cheek colours. The first pose is
 * transparent. Nothing reads the full photo or rebuilds this strip per tick. */
export function eyelid(
  canvas: HTMLCanvasElement | OffscreenCanvas,
  image: HTMLImageElement | ImageBitmap,
  lid: Lid,
  texture?: { method: Method; index: number },
) {
  const { x, y, width, height } = lidBounds(lid);
  const eyeWidth = lid[1];
  const ctx = canvas.getContext("2d", { willReadFrequently: true });
  if (!ctx) throw new Error("Cannot prepare eyelids");
  const fur = 26;
  canvas.width = width;
  const material = texture && textures[texture.method];
  canvas.height = height + (material ? 0 : 2 * fur);
  if (material && texture) {
    ctx.drawImage(image, x - material.x, y - material.y, width, height, 0, 0, width, height);
  } else {
    ctx.drawImage(image, x, y - fur, width, canvas.height, 0, 0, width, canvas.height);
  }
  const pixels = ctx.getImageData(0, 0, width, canvas.height).data;
  const poses = ctx.createImageData(width * (blinkSteps + 1), height);
  const sample = (i: number, j: number) =>
    4 * (i + width * Math.max(0, Math.min(height + 2 * fur - 1, Math.round(j) + fur)));
  for (let i = 0; i < width; i++) {
    const u = clamp((i - margin + 0.5) / eyeWidth);
    const { a: top, b: bottom, join } = lidArc(lid, u);
    const a = top - y,
      b = bottom - y,
      meet = (material && texture ? contour(material.curves[texture.index], u) : join) - y;
    const { upper, lower } = feather(lid, i - margin);
    const edge = clamp(Math.min(i, width - 1 - i) / 7);
    const taper = Math.sqrt(Math.max(0, Math.sin(Math.PI * u)));
    const brow = [0, 0, 0],
      cheek = [0, 0, 0];
    for (let k = -5; !material && k <= 5; k++) {
      const ix = Math.min(width - 1, Math.max(0, i + k));
      const { a, b } = lidArc(lid, clamp((ix - margin + 0.5) / eyeWidth));
      const up = sample(ix, a - y - 8),
        down = sample(ix, b - y + 8);
      for (let ch = 0; ch < 3; ch++) {
        brow[ch] += pixels[up + ch] / 11;
        cheek[ch] += pixels[down + ch] / 11;
      }
    }
    const soft = texture?.method === "tarot" ? 1 : clamp((brow[1] - 70) / 60);
    const lineStrength = (0.67 - 0.22 * soft) * taper;
    for (let j = 0; j < height; j++) {
      const fade = edge * clamp((j + y - upper) / 5.5) * clamp((lower - y - j) / 5.5);
      if (!fade) continue;
      const ratio = clamp((j - a) / Math.max(1, b - a));
      const fiber = sample(i, j < meet ? a - fur + ratio * 15 : b + 10 + ratio * 15);
      const grain = Math.sin(13.8 * i + j * 78.23) * 0.022 + Math.cos(i * 0.66 - j * 1.85) * 0.018;
      const color = material
        ? null
        : brow.map((v, ch) => ((1 - ratio) * v + ratio * cheek[ch]) * 0.58 + pixels[fiber + ch] * 0.42);
      const outside = Math.max(0, a - j, j - b);
      for (let n = 1; n <= blinkSteps; n++) {
        const t = n / blinkSteps;
        const line = a + (meet - a) * t,
          bottom = b + (meet - b) * t;
        const alpha = clamp(Math.max(line - j + 1, j - bottom + 1)) * fade * clamp(1 + t * 1.5 - outside / 5);
        if (alpha <= 0) continue;
        const sigma = (j - line) ** 2;
        const shadow = lineStrength * Math.exp(-sigma / 2.4) + 0.14 * taper * Math.exp(-sigma / 24);
        // The moving rim casts its own shadow until it meets the fur crease.
        const shade = material ? 1 - shadow * clamp(4 * (1 - t)) : 1 + grain - shadow;
        const dest = (i + n * width + j * poses.width) * 4;
        for (let c = 0; c < 3; c++)
          poses.data[dest + c] = (color ? color[c] : pixels[(i + j * width) * 4 + c]) * shade;
        poses.data[dest + 3] = alpha * 255;
      }
    }
  }
  return poses;
}
