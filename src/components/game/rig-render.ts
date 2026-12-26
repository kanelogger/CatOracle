import { meshRenderer } from "./rig-webgl";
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
  // Separable eleven-tap box filter over the occupied strip. Preserve
  // distance-one seeds in both buffers and slide the sum along each row
  // or column instead of sampling all eleven neighbours for each pixel.
  const scratch = plate.slice();
  for (let pass = 0; pass < 4; pass++) {
    const vertical = pass % 2;
    const from = vertical ? scratch : plate, to = vertical ? plate : scratch;
    const stride = vertical ? w : 1;
    const lines = vertical ? w : h, length = vertical ? h : w;
    for (let line = 0; line < lines; line++) {
      let r = 0, g = 0, b = 0, n = 0;
      // Seed the first window, adding each incoming sample once.
      let p = (vertical ? line : line * w) - 10 * stride;
      for (let i = -10; i < length; i++, p += stride) {
        const add = p + 5 * stride, remove = p - 6 * stride;
        if (distance[add]) {
          r += from[add * 4];
          g += from[add * 4 + 1];
          b += from[add * 4 + 2];
          n++;
        }
        if (i >= 1 && distance[remove]) {
          r -= from[remove * 4];
          g -= from[remove * 4 + 1];
          b -= from[remove * 4 + 2];
          n--;
        }
        if (i < 0 || distance[p] < 2) continue;
        to[p * 4] = r / n;
        to[p * 4 + 1] = g / n;
        to[p * 4 + 2] = b / n;
      }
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
  for (let row = 0; row < h; row++) {
    const extra = method === "tarot" ? 0.78 : Math.min(1, Math.max(0.08, (rig.head[1] - row - top) / 80));
    const end = (row + 1) * 4 * w;
    for (let i = row * 4 * w + 3; i < end; i += 4) cover[i] = tex[i] + extra * (cover[i] - tex[i]);
  }
  const plate = occlusion(tex, cover, w, h);
  const step = 8,
    cols = w / step + 1,
    rows = h / step + 1;
  // Bind only the vertices that participate in a visible cell. Membership
  // depends on the original alpha mask, not the current pose.
  const nodes = new Array<Node>(cols * rows);
  const triangles: number[] = [];
  for (let j = 0; j < rows - 1; j++)
    for (let i = 0; i < cols - 1; i++) {
      const a = i + j * cols;
      let visible = false;
      for (let dy = 0; dy <= step && !visible; dy++)
        for (let dx = 0; dx <= step; dx++) {
          if (tex[4 * ((j * step + dy) * w + i * step + dx) + 3] > 0) {
            visible = true;
            break;
          }
        }
      if (visible) triangles.push(a, a + 1, a + cols, a + cols + 1, a + cols, a + 1);
    }
  const used = new Uint8Array(nodes.length);
  for (const i of triangles) used[i] = 1;

  // Path2D stroke hit-testing reconstructs a complex outline on each call.
  // Draw each region once with mesh vertices on pixel centres. Use precise
  // geometry at antialiased boundaries and at fractional attachment points.
  ctx.lineWidth = 19;
  function region(outline: string, stroke: boolean) {
    const path = new Path2D(outline);
    ctx!.clearRect(0, 0, w, h);
    ctx!.save();
    ctx!.translate(0.5 - left, 0.5 - top);
    ctx!.fill(path);
    if (stroke) ctx!.stroke(path);
    ctx!.restore();
    let pixels: Uint8ClampedArray | undefined = ctx!.getImageData(0, 0, w, h).data;
    return {
      path,
      contains(x: number, y: number) {
        if (pixels && x >= left && x < left + w && y >= top && y < top + h) {
          const alpha = pixels[((x - left) + (y - top) * w) * 4 + 3];
          if (alpha === 0 || alpha === 255) return alpha === 255;
        }
        return ctx!.isPointInPath(path, x, y) || (stroke && ctx!.isPointInStroke(path, x, y));
      },
      release() { pixels = undefined; },
    };
  }
  const ears = rig.ears.map(ear => ({ ear, ...region(ear.outline, !rig.hat) }));
  const hat = rig.hat ? region(rig.hat, true) : null;
  function vertex(x: number, y: number) {
    const ear = ears.find(zone => zone.contains(x, y))?.ear;
    const cloth = hat?.contains(x, y) ?? false;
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
  const visible: number[] = [];
  for (let i = 0; i < used.length; i++) {
    if (!used[i]) continue;
    visible.push(i);
    const u = (i % cols) * step, v = Math.floor(i / cols) * step;
    const point = vertex(u + left, v + top);
    bindJaw(point, method);
    nodes[i] = { ...point, u, v };
  }
  for (const ear of ears) ear.release();
  hat?.release();
  // Allocate the full software surface only if the graphics context is
  // unavailable or lost. The masks and all shot coordinates stay intact.
  let frame: ImageData, output: Uint8ClampedArray, coverage: Uint8Array;
  function prepareSoftware() {
    frame = ctx!.createImageData(w, h);
    output = frame.data;
    // For opaque fur, all four neighbours have alpha one. Only the
    // translucent edge needs to be composited with the background plate.
    coverage = new Uint8Array(w * h);
    for (let p = 0; p < (h - 1) * w - 1; p++) {
      const i = p * 4 + 3;
      const alpha = tex[i] + tex[i + 4] + tex[i + 4 * w] + tex[i + 4 * w + 4];
      coverage[p] = alpha === 4 * 255 ? 2 : alpha > 0 ? 1 : 0;
    }
  }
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
        const pixel = ux + vy * w;
        const mask = coverage[pixel];
        if (!mask) continue;
        const k = pixel * 4,
          l = k + 4 * w,
          dst = (x + y * w) * 4;
        const tx = u - ux,
          ty = v - vy;
        const tl = (1 - tx) * (1 - ty),
          tr = tx * (1 - ty),
          bl = (1 - tx) * ty,
          br = tx * ty;
        const intensity = a.light + p * (b.light - a.light) + q * (c.light - a.light);
        const red = (tex[k] * tl + tex[k + 4] * tr + tex[l] * bl + tex[l + 4] * br) * intensity;
        const green = (tex[k + 1] * tl + tex[k + 5] * tr + tex[l + 1] * bl + tex[l + 5] * br) * intensity;
        const blue = (tex[k + 2] * tl + tex[k + 6] * tr + tex[l + 2] * bl + tex[l + 6] * br) * intensity;
        if (mask === 2) {
          output[dst] = red;
          output[dst + 1] = green;
          output[dst + 2] = blue;
          output[dst + 3] = 255;
          continue;
        }
        const opacity = tex[k + 3] * tl + tex[k + 7] * tr + tex[l + 3] * bl + tex[l + 7] * br;
        if (opacity < 1) continue;
        const base = plate[dst + 3] * (1 - opacity / 255);
        const factor = opacity / (opacity + base);
        output[dst] = red * factor + plate[dst] * (1 - factor);
        output[dst + 1] = green * factor + plate[dst + 1] * (1 - factor);
        output[dst + 2] = blue * factor + plate[dst + 2] * (1 - factor);
        output[dst + 3] = opacity + base;
      }
    }
  }

  let render: ReturnType<typeof meshRenderer>;
  try {
    render = meshRenderer(bounds[method], tex, plate, nodes, triangles, visible, contacts);
  } catch {
    // A photo may be available even when accelerated rendering is blocked.
  }
  // All attached planes are measured once, on the unposed photograph.
  // Reuse the head/ear bindings, particularly the hat's Path2D hit tests.
  const bindings: Vertex[] = [];
  return (pose: Pose, anchors: readonly number[]) => {
    const project = projector(rig, pose);
    for (const i of visible) projected[i] = project(nodes[i]);
    const attachments = [];
    for (let i = 0; i < anchors.length; i += 2) {
      const x = anchors[i], y = anchors[i + 1], k = 3 * i / 2;
      const a = project(bindings[k] ??= vertex(x, y));
      const b = project(bindings[k + 1] ??= vertex(x + 5, y));
      const c = project(bindings[k + 2] ??= vertex(x, y + 5));
      attachments.push(a.x - x, a.y - y, (b.x - a.x) / 5, (b.y - a.y) / 5, (c.x - a.x) / 5, (c.y - a.y) / 5);
    }
    const loads = pose.press ? contacts.map(({ side }) => {
      const load = pawLoad(rig, pose, side);
      return { ...contactInsets(load, pose.lean), load };
    }) : [];
    if (render) {
      try {
        const image = render(projected, loads);
        if (image) return { image, attachments, renderer: "webgl2" };
      } catch {
        // A lost or failed drawing buffer must not break the current pose.
      }
      render = undefined;
    }
    if (!frame) prepareSoftware();
    output.set(plate);
    for (let i = 0; i < triangles.length; i += 3) triangle(triangles[i], triangles[i + 1], triangles[i + 2]);
    ctx.putImageData(frame, 0, 0);
    for (let i = 0; i < loads.length; i++) {
      const { mask, x, y } = contacts[i], inset = loads[i];
      ctx.globalAlpha = inset.load;
      ctx.drawImage(mask, x + inset.left, y, mask.width - inset.left - inset.right, mask.height);
    }
    ctx.globalAlpha = 1;
    return { image: off.transferToImageBitmap(), attachments, renderer: "software" };
  };
}
