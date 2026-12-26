import { lotRig } from "./rig-lot";
import { coinsRig } from "./rig-coins";
import { tarotRig } from "./rig-tarot";
import { bind, bindJaw, bounds, contactInsets, contactShade, pawLoad, projector, type Rig, type Pose, type Vertex } from "./rig-motion";
import type { Method } from "@/lib/game";

const rigs: Record<Method, Rig> = { lot: lotRig, coins: coinsRig, tarot: tarotRig };
type Screen = ReturnType<ReturnType<typeof projector>>;
type Node = Vertex & { u: number; v: number };

// Behind the animal, only a thin strip immediately next to the fur can be
// exposed. Carry the incident background colours inwards along that strip,
// keeping the lantern, window and the tree fixed in the original camera.
function occlusion(tex: Uint8ClampedArray, cover: Uint8ClampedArray, w: number, h: number) {
  const plate = new Uint8ClampedArray(tex.length);
  const distance = new Uint8Array(w * h);
  const queue = new Uint32Array(w * h);
  let end = 0;
  for (let y = 1; y < h - 1; y++)
    for (let x = 1; x < w - 1; x++) {
      const p = x + y * w,
        k = p * 4;
      if (cover[k + 3] > 7) continue;
      if (cover[k + 7] <= 7 && cover[k - 1] <= 7 && cover[k + 3 - w * 4] <= 7 && cover[k + 3 + w * 4] <= 7)
        continue;
      distance[p] = 1;
      queue[end++] = p;
      plate[k] = tex[k];
      plate[k + 1] = tex[k + 1];
      plate[k + 2] = tex[k + 2];
    }
  const adjacent = [-1, 1, -w, w];
  for (let i = 0; i < end; i++) {
    const p = queue[i],
      depth = distance[p];
    if (depth > 50) break;
    for (let n = 0; n < 4; n++) {
      const q = p + adjacent[n];
      if (distance[q] || cover[q * 4 + 3] <= 7) continue;
      distance[q] = depth + 1;
      queue[end++] = q;
      let r = 0,
        g = 0,
        b = 0,
        num = 0;
      for (let a = -w; a <= w; a += w)
        for (let d = -1; d <= 1; d++) {
          const f = q + a + d;
          if (!distance[f] || distance[f] > depth) continue;
          r += plate[f * 4];
          g += plate[f * 4 + 1];
          b += plate[f * 4 + 2];
          num++;
        }
      const k = q * 4;
      plate[k] = r / num;
      plate[k + 1] = g / num;
      plate[k + 2] = b / num;
      plate[k + 3] = cover[k + 3];
    }
  }
  // Diffuse colour *inside* the occluded strip. At pointed tips two
  // different background colours meet, leaving a hard diagonal otherwise.
  const scratch = new Uint8ClampedArray(plate.length);
  for (let pass = 0; pass < 4; pass++) {
    const from = pass % 2 ? scratch : plate,
      to = pass % 2 ? plate : scratch;
    for (let i = 0; i < end; i++) {
      const p = queue[i],
        k = p * 4;
      if (distance[p] < 2) {
        to[k] = from[k];
        to[k + 1] = from[k + 1];
        to[k + 2] = from[k + 2];
        continue;
      }
      let r = 0,
        g = 0,
        b = 0,
        n = 0;
      const stride = pass % 2 ? w : 1;
      for (let j = -5; j <= 5; j++) {
        const q = p + stride * j;
        if (!distance[q]) continue;
        r += from[q * 4];
        g += from[q * 4 + 1];
        b += from[q * 4 + 2];
        n++;
      }
      to[k] = r / n;
      to[k + 1] = g / n;
      to[k + 2] = b / n;
    }
  }
  return plate;
}

export function createSurface(method: Method, tex: Uint8ClampedArray) {
  const rig = rigs[method];
  const [left, top, w, h] = bounds[method];
  const off = new OffscreenCanvas(w, h);
  const ctx = off.getContext("2d", { willReadFrequently: true });
  if (!ctx) throw Error("2D canvas unavailable");
  const face = new Path2D(rig.silhouette);
  ctx.save();
  ctx.translate(-left, -top);
  ctx.lineWidth = 3;
  ctx.lineJoin = "round";
  ctx.shadowColor = "black";
  ctx.shadowBlur = 4;
  ctx.fill(face);
  ctx.stroke(face);
  const whiskers = rig.whiskers ? new Path2D(rig.whiskers) : null;
  if (whiskers) {
    ctx.lineCap = "round";
    ctx.lineWidth = 3.2;
    ctx.shadowBlur = 1.5;
    ctx.stroke(whiskers);
  }
  // Add only the load-bearing fur. A stationary border wider than one
  // triangle keeps the toe edge and anything in front of it on the plate.
  ctx.shadowBlur = 0;
  const limbs = rig.grip ? [...rig.paws, rig.grip] : rig.paws;
  for (const { palm: [x, y, rx, ry] } of limbs) {
    ctx.beginPath();
    ctx.ellipse(x, y, rx + 12, ry + 12, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
  const alpha = ctx.getImageData(0, 0, w, h).data;
  for (let i = 3; i < tex.length; i += 4) tex[i] = alpha[i];
  // The clean plate extends beyond the moving fur, especially around the
  // crown. Its wider mask must never change the texture bound to the ears.
  ctx.save();
  ctx.translate(-left, -top);
  ctx.shadowColor = "black";
  ctx.shadowBlur = 5;
  ctx.lineJoin = "round";
  ctx.lineWidth = method === "tarot" ? 6 : 21;
  ctx.stroke(face);
  if (whiskers) {
    ctx.lineWidth = 4;
    ctx.shadowBlur = 1.5;
    ctx.stroke(whiskers);
  }
  ctx.restore();
  const cover = ctx.getImageData(0, 0, w, h).data;
  for (let i = 3; i < tex.length; i += 4) {
    const y = Math.floor(i / (w * 4)) + top;
    const extra = method === "tarot" ? 0.78 : Math.min(1, Math.max(0.08, (rig.head[1] - y) / 80));
    cover[i] = tex[i] + extra * (cover[i] - tex[i]);
  }
  const plate = occlusion(tex, cover, w, h);
  const step = 8,
    cols = w / step + 1,
    rows = h / step + 1;
  const nodes: Node[] = [];
  const triangles: number[] = [];
  const ears = rig.ears.map((ear) => ({ ear, path: new Path2D(ear.outline) }));
  const hat = rig.hat && new Path2D(rig.hat);
  ctx.lineWidth = 19;
  function vertex(x: number, y: number) {
    const ear = ears.find(
      ({ path }) => ctx!.isPointInPath(path, x, y) || (!hat && ctx!.isPointInStroke(path, x, y)),
    )?.ear;
    const cloth = !!hat && (ctx!.isPointInPath(hat, x, y) || ctx!.isPointInStroke(hat, x, y));
    const v = bind(rig, x, y, ear, cloth);
    if (method === "tarot" && x >= 646 && x < 725 && y >= 102 && y <= 201) v.crescent = true;
    if (ear && hat) {
      // The only exposed white ear touches a rigid, embroidered brim.
      // Let the inner shell swivel, but keep the seam sewn to the hat.
      const path = ears[0].path;
      const inset = Math.min(
        ...[
          [-10, 0],
          [10, 0],
          [0, -10],
          [0, 10],
        ].map(([dx, dy]) => (ctx!.isPointInPath(path, x + dx, y + dy) ? 1 : 0)),
      );
      v.flex *= inset * 0.58;
    }
    return v;
  }
  for (let j = 0; j < rows; j++)
    for (let i = 0; i < cols; i++) {
      const u = i * step,
        v = j * step;
      const a = nodes.length;
      const point = vertex(u + left, v + top);
      bindJaw(point, method);
      nodes.push({ ...point, u, v });
      if (i + 1 >= cols || j + 1 >= rows) continue;
      let visible = false;
      for (let dy = 0; dy <= step && !visible; dy++)
        for (let dx = 0; dx <= step; dx++) {
          if (tex[4 * ((v + dy) * w + u + dx) + 3] > 0) {
            visible = true;
            break;
          }
        }
      if (visible) triangles.push(a, a + 1, a + cols, a + cols + 1, a + cols, a + 1);
    }
  const frame = ctx.createImageData(w, h);
  const output = frame.data;
  // Empty cells around the silhouette can never feed the rasteriser.
  // Record the used vertices once and reuse the projection buffer.
  const used = new Uint8Array(nodes.length);
  for (const i of triangles) used[i] = 1;
  const visible: number[] = [];
  for (let i = 0; i < used.length; i++) if (used[i]) visible.push(i);
  const projected = new Array<Screen>(nodes.length);

  // Cache a narrow, transparent strip at each contact. These shadows are
  // anchored to the desk, independent of the rolling wrist and the fur mesh.
  const contacts = rig.paws.map(paw => {
    const { x, y, radius, rise, stop } = paw.contact;
    const x0 = x - radius, y0 = y - rise - 12;
    const mask = new OffscreenCanvas(2 * radius, stop - y0);
    const ink = mask.getContext("2d")!;
    const band = ink.createImageData(mask.width, mask.height);
    for (let j = 0; j < mask.height; j++) {
      for (let i = 0; i < mask.width; i++) {
        band.data[(j * mask.width + i) * 4 + 3] = 255 * contactShade(paw, x0 + i + 0.5, y0 + j + 0.5);
      }
    }
    ink.putImageData(band, 0, 0);
    return { mask, x: x0 - left, y: y0 - top, side: Math.sign(paw.palm[0] - rig.chest[0]) };
  });

  // Rasterise the projected triangles with bilinear texture sampling. The
  // motion limits keep this front surface single-valued. No per-pixel sorting.
  function triangle(ia: number, ib: number, ic: number) {
    const a = projected[ia],
      b = projected[ib],
      c = projected[ic];
    const x1 = b.x - a.x,
      y1 = b.y - a.y,
      x2 = c.x - a.x,
      y2 = c.y - a.y;
    const determinant = x1 * y2 - x2 * y1;
    if (determinant < 0.01) return;
    const x0 = Math.max(0, Math.ceil(Math.min(a.x, b.x, c.x) - 0.5 - left));
    const x3 = Math.min(w - 1, Math.floor(Math.max(a.x, b.x, c.x) - 0.5 - left));
    const y0 = Math.max(0, Math.ceil(Math.min(a.y, b.y, c.y) - 0.5 - top));
    const y3 = Math.min(h - 1, Math.floor(Math.max(a.y, b.y, c.y) - 0.5 - top));
    const u0 = nodes[ia].u - 0.5,
      v0 = nodes[ia].v - 0.5;
    const su = nodes[ib].u - nodes[ia].u,
      sv = nodes[ic].v - nodes[ia].v;
    const dx = x0 + left + 0.5 - a.x;
    const du = y2 / determinant,
      dv = -y1 / determinant;
    for (let y = y0; y <= y3; y++) {
      const dy = y + top + 0.5 - a.y;
      let p = du * dx - (dy * x2) / determinant,
        q = dv * dx + (dy * x1) / determinant;
      for (let x = x0; x <= x3; x++, p += du, q += dv) {
        if (p < -0.00001 || q < -0.00001 || p + q > 1.00001) continue;
        const u = u0 + p * su,
          v = v0 + q * sv;
        if (u < 0 || v < 0 || u >= w - 1 || v >= h - 1) continue;
        const ux = u | 0,
          vy = v | 0;
        const k = (ux + vy * w) * 4,
          dst = (x + y * w) * 4;
        const tx = u - ux,
          ty = v - vy;
        const tl = (1 - tx) * (1 - ty),
          tr = tx * (1 - ty),
          bl = (1 - tx) * ty,
          br = tx * ty;
        const opacity = tex[k + 3] * tl + tex[k + 7] * tr + tex[k + 4 * w + 3] * bl + tex[k + 4 * w + 7] * br;
        if (opacity < 1) continue;
        const intensity = a.light + p * (b.light - a.light) + q * (c.light - a.light);
        const base = plate[dst + 3] * (1 - opacity / 255);
        const factor = opacity / (opacity + base);
        for (let ch = 0; ch < 3; ch++) {
          const t = k + ch;
          const rgb = tex[t] * tl + tex[t + 4] * tr + tex[t + 4 * w] * bl + tex[t + 4 * w + 4] * br;
          output[dst + ch] = rgb * intensity * factor + plate[dst + ch] * (1 - factor);
        }
        output[dst + 3] = opacity + base;
      }
    }
  }

  return (pose: Pose, anchors: readonly number[]) => {
    const project = projector(rig, pose);
    for (const i of visible) projected[i] = project(nodes[i]);
    output.set(plate);
    for (let i = 0; i < triangles.length; i += 3) triangle(triangles[i], triangles[i + 1], triangles[i + 2]);
    ctx.putImageData(frame, 0, 0);
    if (pose.press) {
      for (const { mask, x, y, side } of contacts) {
        const load = pawLoad(rig, pose, side);
        const inset = contactInsets(load, pose.lean);
        ctx.globalAlpha = load;
        ctx.drawImage(mask, x + inset.left, y, mask.width - inset.left - inset.right, mask.height);
      }
      ctx.globalAlpha = 1;
    }
    const attachments = [];
    for (let i = 0; i < anchors.length; i += 2) {
      const x = anchors[i],
        y = anchors[i + 1],
        at = (u: number, v: number) => project(vertex(u, v));
      const a = at(x, y),
        b = at(x + 5, y),
        c = at(x, y + 5);
      attachments.push(a.x - x, a.y - y, (b.x - a.x) / 5, (b.y - a.y) / 5, (c.x - a.x) / 5, (c.y - a.y) / 5);
    }
    return { image: off.transferToImageBitmap(), attachments };
  };
}
