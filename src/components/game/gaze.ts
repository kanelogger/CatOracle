import type { Method } from "@/lib/game";

export type Lid = [x: number, width: number, top: number[], bottom: number[]];
export function lightCenter([left, right]: [Lid, Lid]) {
  return { x: Math.round((left[0] + right[0] + right[1]) / 2), y: left[2][0] + 80 };
}
type Iris = [x: number, y: number, radius: number, headTilt: number];
type Face = {
  pair: [Iris, Iris];
  glints: [[number, number], [number, number]];
  colors: [string, string, string];
  pupil: number;
};

// Optical axes, measured on the original 1672 x 941 portraits. The tabby
// tilts its head, so the vertical axis of each pupil is angled too.
const faces: Record<Method, Face> = {
  lot: {
    pair: [
      [471, 282, 21.5, 0.31],
      [584, 314, 21, 0.11],
    ],
    glints: [[473, 278], [581, 310]],
    colors: ["#2d1206", "#975012", "#faba49"],
    pupil: 0.24,
  },
  coins: {
    pair: [
      [405.5, 272, 22, 0.05],
      [517, 271, 22, -0.06],
    ],
    glints: [[406, 269], [514, 268]],
    colors: ["#211304", "#a26e22", "#f6c974"],
    pupil: 0.21,
  },
  tarot: {
    pair: [
      [445, 314, 20, 0.04],
      [545, 312, 19.5, -0.07],
    ],
    glints: [[443, 310], [542, 309]],
    colors: ["#281427", "#6b4f76", "#bfabd9"],
    pupil: 0.22,
  },
};

const hall: Record<Method, Face> = {
  lot: {
    ...faces.lot,
    pair: [
      [338, 348, 16, 0.11],
      [422.5, 356, 16, -0.04],
    ],
    glints: [[338, 345], [421, 352]],
  },
  coins: {
    ...faces.coins,
    pair: [
      [805.5, 358.5, 16, 0.03],
      [883.5, 358.5, 16, -0.04],
    ],
    glints: [[805, 355], [882, 355]],
  },
  tarot: {
    ...faces.tarot,
    pair: [
      [1315, 382, 15.5, 0.07],
      [1390.5, 381, 15.5, -0.02],
    ],
    glints: [[1315, 378], [1388, 378]],
  },
};

// Frame the same face on both sides of the cut. Keep the horizon level:
// the tabby's head tilts in the close-up, but its surroundings do not.
export function portraitCamera(method: Method, crop: { left: number; top: number; scale: number }) {
  const [a, b] = hall[method].pair;
  const [c, d] = faces[method].pair;
  const separation = (p: Iris, q: Iris) => Math.hypot(q[0] - p[0], q[1] - p[1]);
  const scale = crop.scale * separation(c, d) / separation(a, b);
  return {
    left: crop.left + ((c[0] + d[0]) * crop.scale - (a[0] + b[0]) * scale) / 2,
    top: crop.top + ((c[1] + d[1]) * crop.scale - (a[1] + b[1]) * scale) / 2,
    scale,
  };
}

export function eyeGlints(method: Method, inHall: boolean) {
  return (inHall ? hall : faces)[method].glints;
}

export function gazeDirection(x: number, y: number) {
  // A common fixation point in front of both eyes. Limit the excursion even
  // on ultrawide displays, where the outer corners are a long way off screen.
  const z = 1 / Math.hypot(1, x, y);
  return { x: 0.41 * x * z, y: 0.245 * y * z };
}

export function eyeBounds(method: Method, inHall = false) {
  const [a, b] = (inHall ? hall : faces)[method].pair;
  const left = Math.floor(a[0] - 26),
    top = Math.min(a[1], b[1]) - 26;
  return { left, top, width: Math.ceil(b[0] + 26 - left), height: Math.abs(a[1] - b[1]) + 52 };
}

const resolution = 2;

function irisLayer([x, y, r]: Iris, [left, width, top, bottom]: Lid, face: Face) {
  const layer = document.createElement("canvas");
  const half = 26;
  layer.width = layer.height = half * 2 * resolution;
  const ctx = layer.getContext("2d");
  if (!ctx) return;
  ctx.scale(resolution, resolution);
  ctx.translate(half, half);
  const edge = new Path2D();
  top.forEach((n, i) => edge.lineTo(left + (i * width) / (top.length - 1) - x, n - y + 1));
  for (let i = bottom.length - 1; i >= 0; i--)
    edge.lineTo(left + (i * width) / (bottom.length - 1) - x, bottom[i] - y - 1);
  edge.closePath();
  ctx.clip(edge);
  const base = ctx.createLinearGradient(0, -r * 0.63, 0, r * 0.85);
  face.colors.forEach((color, i) => base.addColorStop(i * 0.5, color));
  ctx.fillStyle = base;
  ctx.fillRect(-r, -r, 2 * r, 2 * r);
  // Fine radial stromal fibres and a darker perimeter, baked once. Blend
  // back to the photographed limbal ring before reaching either eyelid.
  for (let i = 0; i < 142; i++) {
    const a = (i * 2 * Math.PI) / 142;
    const length = r * (0.71 + 0.22 * Math.sin(i * 3.78));
    ctx.beginPath();
    ctx.moveTo(r * 0.2 * Math.cos(a), r * 0.2 * Math.sin(a));
    ctx.lineTo(length * Math.cos(a + 0.054), length * Math.sin(a + 0.054));
    ctx.lineWidth = 0.45;
    ctx.strokeStyle = i % 3 ? "#2914171e" : "#fff5cb23";
    ctx.stroke();
  }
  const ring = ctx.createRadialGradient(0, 0, 0, 0, 0, r);
  ring.addColorStop(0, "#fff");
  ring.addColorStop(0.67, "#fff");
  ring.addColorStop(0.93, "#ffffff00");
  ctx.globalCompositeOperation = "destination-in";
  ctx.fillStyle = ring;
  ctx.fillRect(-half, -half, half * 2, half * 2);
  return { layer, edge, half };
}

/** Project a slit in the rotating iris plane. The two basis vectors
 * shrink under oblique viewing, while the reflections on the cornea barely move. */
export function irisProjection(nx: number, ny: number, tilt: number) {
  const nz = Math.sqrt(1 - nx * nx - ny * ny);
  const cos = Math.cos(tilt),
    sin = Math.sin(tilt);
  const k = 1 / (1 + nz);
  const xx = 1 - k * nx * nx,
    xy = -k * nx * ny,
    yy = 1 - k * ny * ny;
  return [xx * cos + xy * sin, xy * cos + yy * sin, xy * cos - xx * sin, yy * cos - xy * sin] as const;
}

const hallIrises: Partial<Record<Method, ReturnType<typeof irisLayer>[]>> = {};
export function watchGaze(canvas: HTMLCanvasElement, method: Method, lids: [Lid, Lid], seat?: number) {
  const face = (seat !== undefined ? hall : faces)[method],
    bounds = eyeBounds(method, seat !== undefined);
  const ctx = canvas.getContext("2d");
  if (!ctx) return;
  canvas.width = bounds.width * resolution;
  canvas.height = bounds.height * resolution;
  ctx.scale(resolution, resolution);
  const brushes = () => face.pair.map((iris, i) => irisLayer(iris, lids[i], face));
  let layers = seat === undefined ? brushes() : hallIrises[method];
  const glints = canvas.parentElement!.querySelectorAll<HTMLElement>("[data-glint]");
  let frame = 0,
    last = 0,
    timer = 0,
    attention = 0;
  let dx = 0,
    dy = 0,
    dilation = 1;
  let target = { x: 0, y: 0 },
    aperture = 1;
  let pointer: { x: number; y: number } | null = null;
  function paint() {
    if (!ctx) return;
    ctx.clearRect(0, 0, bounds.width, bounds.height);
    // At rest let the portrait supply the entire eye.
    const amount = Math.abs(dx) + Math.abs(dy) + Math.abs(dilation - 1);
    const opacity = amount < 0.002 ? 0 : Math.min(1, amount / 0.115);
    const alpha = String(opacity);
    if (canvas.style.opacity !== alpha) {
      canvas.style.opacity = alpha;
      glints.forEach(el => { el.style.opacity = String(1 - opacity); });
    }
    if (!opacity) return;
    // Only listeners need an iris overlay, and only after the speaker
    // has their attention. Keep their tiny brushes across hall visits.
    if (!layers) {
      layers = brushes();
      if (layers.every(Boolean)) hallIrises[method] = layers;
    }
    if (!layers.every(Boolean)) return;
    for (let i = 0; i < 2; i++) {
      const [x, y, r, tilt] = face.pair[i];
      const { layer, half, edge } = layers[i]!;
      ctx.save();
      ctx.translate(x - bounds.left, y - bounds.top);
      ctx.drawImage(layer, -half, -half, half * 2, half * 2);
      ctx.clip(edge);
      ctx.save();
      ctx.translate(dx * r, dy * r);
      ctx.transform(...irisProjection(dx, dy, tilt), 0, 0);
      const w = r * face.pupil * dilation;
      const h = r * 0.55;
      ctx.beginPath();
      ctx.moveTo(0, -h);
      ctx.bezierCurveTo(w * 1.34, -h * 0.63, w * 1.34, h * 0.45, 0, h);
      ctx.bezierCurveTo(-w * 1.34, h * 0.45, -w * 1.34, -h * 0.63, 0, -h);
      const glass = ctx.createLinearGradient(0, -h, 0, h);
      glass.addColorStop(0, "#090508");
      glass.addColorStop(0.57, method === "tarot" ? "#100b1d" : "#0b0806");
      glass.addColorStop(1, method === "coins" ? "#2b2b19" : "#2d1b1d");
      ctx.fillStyle = glass;
      ctx.fill();
      ctx.strokeStyle = "#1407109a";
      ctx.lineWidth = 0.9;
      ctx.stroke();
      ctx.restore();
      const [gx, gy] = face.glints[i];
      const u = gx - x + r * dx * 0.26,
        v = gy - y + r * dy * 0.26;
      const glint = ctx.createRadialGradient(u, v, 0, u, v, r * 0.17);
      glint.addColorStop(0, "#ffffff");
      glint.addColorStop(0.48, "#f3f7ffec");
      glint.addColorStop(0.69, "#def2ff45");
      glint.addColorStop(1, "#dddeff00");
      ctx.fillStyle = glint;
      ctx.fillRect(u - 4, v - 4, 8, 8);
      ctx.beginPath();
      ctx.arc(u + (i ? -4.4 : 4.4), v + 1.5, 0.98, 0, Math.PI * 2);
      ctx.fillStyle = "#fff4dcdd";
      ctx.fill();
      ctx.restore();
    }
  }

  function schedule() {
    if (!frame) frame = requestAnimationFrame(move);
  }
  function move(now: number) {
    frame = 0;
    if (pointer) {
      const rect = canvas.getBoundingClientRect();
      target = gazeDirection(
        (pointer.x - rect.x - rect.width / 2) / Math.max(1, rect.width * 1.6),
        (pointer.y - rect.y - rect.height / 2) / Math.max(1, rect.width * 1.2),
      );
      pointer = null;
    }
    const dt = Math.min(40, now - last);
    const approach = (a: number, b: number, tau: number) =>
      Math.abs(a - b) < 0.002 ? b : b + (a - b) * Math.exp(-dt / tau);
    last = now;
    dx = approach(dx, target.x, 68);
    dy = approach(dy, target.y, 68);
    dilation = approach(dilation, aperture, 145);
    paint();
    if (dx !== target.x || dy !== target.y || dilation !== aperture) schedule();
  }
  function rest() {
    clearTimeout(timer);
    pointer = null;
    target = { x: 0, y: 0 };
    aperture = 1;
    schedule();
  }
  function look(x: number, y: number, open: number) {
    pointer = { x, y };
    aperture = open;
    clearTimeout(timer);
    timer = window.setTimeout(rest, 2000);
    schedule();
  }
  function follow(e: PointerEvent) {
    if (!e.isPrimary || (e.type === "pointermove" && e.pointerType === "touch")) return;
    if (e.target instanceof Element && e.target.closest("header,dialog")) return;
    look(e.clientX, e.clientY, 1.12);
  }
  function read(e: Event) {
    if (!(e.target instanceof HTMLTextAreaElement) || e.target.id !== "question") return;
    const box = e.target.getBoundingClientRect();
    look(box.x + box.width / 2, box.y + box.height / 2, 1.27);
  }
  if (seat === undefined) {
    document.addEventListener("pointermove", follow);
    document.addEventListener("pointerdown", follow);
    document.addEventListener("focusin", read);
    document.addEventListener("input", read);
    window.addEventListener("blur", rest);
  }
  function speaker(index: number) {
    if (seat === undefined) return;
    clearTimeout(attention);
    if (index === seat) {
      rest();
      return;
    }
    // Each listener glances at the speaker at its own pace. A quick swipe
    // through the row cancels the pending reaction to the intermediate cat.
    attention = window.setTimeout(
      () => {
        target = gazeDirection((index - seat) * 1.36, (index - seat) * 0.08);
        aperture = 1.08;
        clearTimeout(timer);
        timer = window.setTimeout(rest, 1250 + 175 * seat);
        schedule();
      },
      165 + seat * 145,
    );
  }
  function stop() {
    clearTimeout(attention);
    cancelAnimationFrame(frame);
    clearTimeout(timer);
    document.removeEventListener("pointermove", follow);
    document.removeEventListener("pointerdown", follow);
    document.removeEventListener("focusin", read);
    document.removeEventListener("input", read);
    window.removeEventListener("blur", rest);
  }
  return { speaker, stop };
}
