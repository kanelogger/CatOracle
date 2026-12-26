type Kind = "coins" | "tarot";

// The suspension pins and the outlines below are in the photograph's
// original coordinate system. Only the rigid pendant is allowed to move.
export const pins = {
  coins: { x: 477, y: 554, length: 0.084, drag: 3.5, amplitude: 0.185 },
  tarot: { x: 678.5, y: 105, length: 0.051, drag: 2.08, amplitude: 0.276 },
};

export function pendulum(kind: Kind, time: number) {
  const { length, drag, amplitude } = pins[kind];
  const w = Math.sqrt(9.81 / length - drag * drag);
  return amplitude * Math.exp(-time * drag) * Math.sin(time * w);
}

function jade() {
  const ring = new Path2D();
  ring.ellipse(476.8, 596.4, 35.9, 35.4, 0, 0, Math.PI * 2);
  ring.moveTo(487, 596);
  ring.ellipse(476.8, 596, 10.3, 9.8, 0, 0, Math.PI * 2, true);
  const cord = new Path2D();
  if (cord.roundRect) cord.roundRect(473, 554, 8, 36, 3);
  else cord.rect(473, 554, 8, 36);
  const cover = new Path2D();
  cover.ellipse(476.8, 596.4, 37.2, 36.7, 0, 0, Math.PI * 2);
  cover.rect(472.5, 554, 9, 12);
  return { ring, cord, cover };
}

function behind(ctx: CanvasRenderingContext2D, cover: Path2D) {
  ctx.save();
  ctx.clip(cover);
  const fur = ctx.createLinearGradient(0, 554, 0, 635);
  fur.addColorStop(0, "#161411");
  fur.addColorStop(1, "#060506");
  ctx.fillStyle = fur;
  ctx.fillRect(437, 550, 82, 90);
  ctx.restore();
}

const { x, y } = pins.coins;
const left = x - 70, top = y - 5;
const width = 140, height = 104;
export const pendantCrop = { left, top, width, height };
const tiles = new WeakMap<HTMLImageElement, HTMLCanvasElement>();

function bevel(ctx: CanvasRenderingContext2D, ring: Path2D) {
  ctx.save();
  ctx.shadowColor = "#000b";
  ctx.shadowBlur = 6;
  ctx.shadowOffsetY = 6;
  ctx.fillStyle = "#514128";
  ctx.fill(ring);
  ctx.restore();
}

// One unmasked copy of the decoded 140 × 104 crop. Keep the fur, bevel,
// ring and cord separate so the highlight still passes underneath the cord.
// These tiles have the same 2× density as the visible canvas.
function prepare(image: HTMLImageElement, { cover, ring, cord }: ReturnType<typeof jade>, tile?: ImageData) {
  const cached = tiles.get(image);
  if (cached) return cached;
  const crop = document.createElement("canvas");
  crop.width = width;
  crop.height = height;
  const source = crop.getContext("2d");
  const atlas = document.createElement("canvas");
  atlas.width = width * 2;
  atlas.height = height * 2 * 4;
  const ctx = atlas.getContext("2d");
  if (!source || !ctx) return;
  if (tile) source.putImageData(tile, 0, 0);
  else source.drawImage(image, left, top, width, height, 0, 0, width, height);
  ctx.setTransform(2, 0, 0, 2, -2 * left, -2 * top);
  behind(ctx, cover);
  ctx.translate(0, height);
  bevel(ctx, ring);
  for (const path of [ring, cord]) {
    ctx.translate(0, height);
    ctx.save();
    ctx.clip(path);
    ctx.drawImage(crop, left, top);
    ctx.restore();
  }
  tiles.set(image, atlas);
  return atlas;
}

// A drawImage from the full photograph can defer a large GPU readback
// until the first clip. Reuse the worker's pixels before the first tap.
export function primePendant(image: HTMLImageElement, tile: ImageData) {
  if (tile.width !== width || tile.height !== height || tiles.has(image)) return;
  try {
    prepare(image, jade(), tile);
  } catch {
    // On a constrained device swing() can still use the original image.
  }
}

/** The arc has a small component towards the camera. Project the front and
 * bevel separately; the highlight travels across the metal as the normal turns. */
export function swing(canvas: HTMLCanvasElement, image: HTMLImageElement, direction: number) {
  const ctx = canvas.getContext("2d");
  if (!ctx || typeof Path2D === "undefined") return;
  const paths = jade();
  const { ring, cord, cover } = paths;
  let atlas: HTMLCanvasElement | undefined;
  try {
    atlas = prepare(image, paths);
  } catch {
    // A constrained browser can still draw the original paths directly.
  }
  const layer = (row: number) => {
    if (atlas) {
      ctx.drawImage(atlas, 0, row * height * 2, width * 2, height * 2, left, top, width, height);
    } else if (row === 0) behind(ctx, cover);
    else if (row === 1) bevel(ctx, ring);
    else {
      ctx.save();
      ctx.clip(row === 2 ? ring : cord);
      ctx.drawImage(image, left, top, width, height, left, top, width, height);
      ctx.restore();
    }
  };
  const start = performance.now();
  let frame = 0;
  function draw(now: number) {
    if (!ctx) return;
    const t = Math.max(0, (now - start) / 1000);
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    if (t > 2.2) return;
    const angle = direction * pendulum("coins", t);
    const twist = direction * pendulum("coins", t * 1.37) * 1.4;
    const z = Math.sin(twist);
    ctx.setTransform(2, 0, 0, 2, -2 * left, -2 * top);
    ctx.globalAlpha = Math.min(1, t * 35, (2.2 - t) * 4);
    layer(0);
    ctx.translate(x, y);
    ctx.rotate(angle);
    ctx.scale(Math.cos(twist), Math.cos(angle * 0.24));
    ctx.translate(-x, -y);
    ctx.save();
    ctx.translate(z * 4, 0);
    layer(1);
    ctx.restore();
    layer(2);
    ctx.save();
    const gleam = ctx.createLinearGradient(x - 28 + z * 68, y, x + 30 + z * 68, y + 11);
    gleam.addColorStop(0, "#ffedb700");
    gleam.addColorStop(0.4, "#fff9d810");
    gleam.addColorStop(0.48, "#fffde378");
    gleam.addColorStop(0.61, "#ffdeb415");
    gleam.addColorStop(1, "#ffdeba00");
    ctx.fillStyle = gleam;
    ctx.globalAlpha *= Math.min(1, Math.abs(z) * 4);
    ctx.fill(ring);
    ctx.restore();
    layer(3);
    frame = requestAnimationFrame(draw);
  }
  frame = requestAnimationFrame(draw);
  return () => {
    cancelAnimationFrame(frame);
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, canvas.width, canvas.height);
  };
}
