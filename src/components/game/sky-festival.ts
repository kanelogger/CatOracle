import type { LotLevel } from "@/lib/ritual/lots";

type Ctx = CanvasRenderingContext2D;
export type WharfCrop = { image: HTMLImageElement; left: number; top: number; scale: number };
const { sin, cos, PI } = Math;

// Paper dye, lights receding over the bridge and the warmth of the river mist.
const nights = {
  上上: { dye: 0.12, count: 31, haze: "#fb873537" },
  上: { dye: 0.02, count: 20, haze: "#fa744539" },
  中: { dye: 0.18, count: 11, haze: "#bd728526" },
  下: { dye: 0.04, count: 0, haze: "#ca7d4723" },
  下下: { dye: 0.14, count: 0, haze: "#5882bb24" },
} satisfies Record<LotLevel, { dye: number; count: number; haze: string }>;

function sheet(width: number, height: number) {
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  return canvas.getContext("2d")!;
}

function bloom(c: Ctx, x: number, y: number, rx: number, ry: number, color: string) {
  c.save();
  c.translate(x, y);
  c.scale(rx, ry);
  const light = c.createRadialGradient(0, 0, 0, 0, 0, 1);
  light.addColorStop(0, color);
  const opacity = parseInt(color.slice(7), 16);
  light.addColorStop(0.56, color.slice(0, 7) + Math.round(opacity * 0.27).toString(16).padStart(2, "0"));
  light.addColorStop(1, color.slice(0, 7) + "00");
  c.fillStyle = light;
  c.fillRect(-1, -1, 2, 2);
  c.restore();
}

function oval(c: Ctx, y: number, xRadius: number, yRadius: number, color: string) {
  c.beginPath();
  c.ellipse(0, y, xRadius, yRadius, 0, 0, PI * 2);
  c.fillStyle = color;
  c.fill();
}

function stroke(c: Ctx, path: string, color: string, weight: number) {
  c.strokeStyle = color;
  c.lineWidth = weight;
  c.stroke(new Path2D(path));
}

// Light passing through thin rice paper. The folds are lit from below,
// except on the silk lanterns where the wire cage surrounds a central flame.
function* lantern(hanging: boolean, dye: number, random: () => number) {
  const c = sheet(320, 416);
  const img = c.createImageData(320, 416);
  for (let row = 0; row < 382; row++) {
    if (row % 20 === 0) yield;
    const y = (row - 206) / 171;
    const fibre = (random() - 0.5) * 0.039;
    for (let col = 0; col < 320; col++) {
      const x = (col - 160) / 144;
      const v = y - (hanging ? 0.02 : 0.61);
      const u = x + 0.07 + 0.043 * y;
      const flux = 1.19 - Math.sqrt(u * u * 0.87 + v * v * (hanging ? 0.82 : 0.4)) * 0.95;
      const slat = hanging
        ? sin((y - x * x * 0.084) * 103) * 0.039
        : 0.037 * sin(x * 46 + 3 * y + sin(y * 7 + x * 5)) + 0.017 * cos(x * 104 - y * 8);
      const grain = fibre + (random() - 0.5) * 0.088;
      const light = Math.max(0, Math.min(1.07, flux + grain + slat + dye - (hanging ? 0.13 : 0)));
      const p = 4 * (row * 320 + col);
      img.data[p] = 137 + 201 * light;
      img.data[p + 1] = 11 + 218 * light * light;
      img.data[p + 2] = 5 + 156 * light ** 4;
      img.data[p + 3] = 255;
    }
  }
  c.putImageData(img, 0, 0);
  c.translate(160, 206);
  c.scale(2, 2);
  const body = hanging
    ? new Path2D("M-28 -69 C-97 -48 -95 49 -27 68 Q0 74 27 68 C95 49 97 -48 28 -69 Q0 -75 -28 -69Z")
    : new Path2D("M-44 86 Q-57 57 -68 8 C-76 -35 -74 -78 -59 -90 Q-20 -102 50 -95 Q67 -94 70 -73 C80 -12 60 50 44 86 Q0 98 -44 86Z");
  c.globalCompositeOperation = "destination-in";
  c.fill(body);
  c.globalCompositeOperation = "source-over";
  c.save();
  c.clip(body);
  for (let i = 0; i < 460; i++) {
    const x = random() * 154 - 77, y = random() * 184 - 92;
    c.beginPath();
    c.moveTo(x, y);
    c.lineTo(x + random() * 5 - 2, y + random() * 17);
    c.strokeStyle = i % 3 ? "#ffe6aa26" : "#5a170327";
    c.lineWidth = 0.18 + random() * 0.54;
    c.stroke();
  }
  if (hanging) {
    for (let i = -4; i <= 4; i++) {
      const x = sin((i - 0.25) * 0.385);
      stroke(c, `M${x * 32} -72 C${x * 95} -40 ${x * 95} 40 ${x * 32} 70`, "#7d210991", 1.7);
    }
  } else {
    // Overlapping paper panels and the dark, folded upper lip.
    c.fillStyle = "#66110545";
    c.fill(new Path2D("M-64 -90 Q5 -78 69 -91 L40 -110H-64Z"));
    c.fillStyle = "#6e0f0236";
    c.fill(new Path2D("M-33 -89 Q-32 12 -21 86 L-65 101 L-84 -96Z"));
    c.fill(new Path2D("M46 -89 Q45 12 32 85 L71 99 L91 -94Z"));
    stroke(c, "M-65 -90Q-8 -78 65 -91 M-33 -87 Q-32 12 -21 86 M46 -89Q45 12 32 85", "#63130062", 1.25);
    stroke(c, "M-31 -87Q-30 11 -19 86 M44 -89Q43 12 30 85", "#ffe99888", 0.86);
    // A single plum spray printed across the near fold.
    stroke(c, "M-76 16Q-53 -15 -41 -19Q-8 -25 1 -48 M-36 -20L-23 -46L-24 -59 M-22 -27L-8 -24L5 -27", "#521510a8", 1.8);
    for (const [x, y, radius] of [[-41, -18, 4], [-24, -47, 3], [-7, -37, 4], [3, -48, 2], [5, -26, 3]]) {
      c.save();
      c.translate(x, y);
      for (let i = 0; i < 5; i++) {
        c.rotate(PI * 0.4);
        oval(c, radius, radius * 0.66, radius * 0.84, "#861210b8");
      }
      oval(c, 0, 1.2, 1.2, "#ffda6e");
      c.restore();
    }
  }
  c.restore();
  c.strokeStyle = "#ff925596";
  c.lineWidth = 0.93;
  c.stroke(body);
  if (hanging) {
    for (const sign of [-1, 1]) {
      c.save();
      c.scale(1, sign);
      oval(c, 70, 28, 8.4, "#742610");
      const brass = c.createLinearGradient(-28, 0, 28, 0);
      for (const [j, color] of ["#32120a", "#9d581a", "#532109", "#d98a32", "#351105"].entries())
        brass.addColorStop(j / 4, color);
      c.fillStyle = brass;
      c.fillRect(-28, 69, 56, 10);
      for (let i = -4; i <= 4; i++) {
        c.fillStyle = "#e9a251";
        c.fillRect(6 * i, 70 + 3 * cos(i * 0.4), 2.5, 5.3);
      }
      oval(c, 79, 28, 7, "#b87131");
      oval(c, 79, 26, 5.7, "#34130d");
      if (sign > 0) oval(c, 79, 21, 4.6, "#ffdf82");
      c.restore();
    }
  } else {
    oval(c, 85, 44.5, 10.2, "#ae3b12");
    oval(c, 85, 43.2, 8.5, "#ffe185");
    stroke(c, "M-42 85L42 85 M-15 77L16 94", "#924614", 1.4);
    oval(c, 86, 9.6, 3.3, "#492107");
    bloom(c, -2, 82, 29, 21, "#ffca57df");
    c.fillStyle = "#fffcca";
    c.fill(new Path2D("M-6 86 Q-6 81 0 74 Q-1 80 4 86Z"));
  }
  return c.canvas;
}

// Preserve the exact painted petals and bamboo raft from the near shore.
function riverLamp(plate: HTMLImageElement) {
  const c = sheet(125, 75);
  c.clip(new Path2D(
    "M9 20L4 17L10 16L8 9Q20 11 29 19 Q28 9 43 0L47 4L51 1Q68 3 77 20Q90 6 105 2Q112 6 112 18L124 13Q119 38 99 51Q115 51 109 64C100 75 23 75 15 65L15 55L27 50Q13 43 9 20Z",
  ));
  c.drawImage(plate, 51, 746, 125, 75, 0, 0, 125, 75);
  // Filter out the hard edge of the cutout once. A smaller spot crosses
  // the focal plane in the foreground. The reflection is softer still.
  const soften = (width: number) => {
    const reduced = sheet(width, Math.round(width * .6));
    reduced.drawImage(c.canvas, 0, 0, width, reduced.canvas.height);
    return reduced.canvas;
  };
  return { near: soften(60), far: soften(28), reflected: soften(16) };
}

// A narrow, broken path of light on rippling water. The spacing of each
// highlight grows towards the viewer, and the contact reflection stays put.
function glimmer(c: Ctx, x: number, y: number, w: number, depth: number, time: number, crest: HTMLCanvasElement) {
  bloom(c, x, y + depth * 0.23, w, depth * 0.67, "#ff70162b");
  for (let i = 0; i < 38; i++) {
    const f = (i / 38) ** 1.4;
    const phase = 761 * i + time * (1.1 + i * 0.022);
    const dr = (0.23 + f) * sin(phase) * 0.36;
    const len = w * (0.13 + 0.18 * f + 0.12 * cos(phase + 1.8));
    const ripple = sin(i * 5.72 + time * 2.1);
    c.globalAlpha = (1 - f) ** 1.45 * (.43 + .29 * cos(phase));
    c.drawImage(crest, x + w * dr - len * .7, y + f * depth + ripple * 1.9, len * 1.4, 2.2 + 2 * f);
  }
  c.globalAlpha = 1;
}

export function* festivalLights(
  level: LotLevel,
  id: number,
  width: number,
  height: number,
  mobile: boolean,
  crop?: WharfCrop,
  paper?: HTMLImageElement,
) {
  let state = id + 1009;
  const random = () => {
    state = (Math.imul(state, 1664525) + 1013904223) >>> 0;
    return state / 4294967296;
  };
  const { dye, count, haze } = nights[level];
  // In rain and snow the paper lantern hangs under shelter, tethered by a
  // silk cord. On fine nights loose lanterns rise over the bridge instead.
  const hanging = count === 0;
  // Keep the cluster independent of whether the close-up was cached.
  const light = paper && !hanging ? paper : yield* lantern(hanging, dye, random);
  state = id + 3473;
  // Prefilter once for the distant lamps. A single point-sample of the
  // full-size flame would flicker as a tiny lamp drifts across a pixel.
  const far = sheet(36, 48);
  far.drawImage(light, 0, 0, 36, 48);
  const lotus = !mobile && crop && riverLamp(crop.image);
  const crest = sheet(48, 8);
  bloom(crest, 24, 4, 24, 4, "#ffab4dee");
  bloom(crest, 29, 3, 11, 2, "#fff4b9dd");
  const water = crop ? (650 - crop.top) * crop.scale : height * 0.565;
  const span = height - water;
  const scale = Math.min(1.04, width * (mobile ? 0.00104 : 0.00058));
  const cluster: { x: number; y: number; size: number; phase: number }[] = [];
  // Reject positions over the projecting roof, the tassels or another lamp.
  // A fixed seed keeps the same gathering in view when a reading is reopened.
  for (let j = 0; cluster.length < count && j < count * 5; j++) {
    const x = width * (mobile ? 0.5 + random() * 0.46 : 0.24 + random() * 0.237);
    const y = height * (0.135 + random() * 0.346);
    const size = scale * (0.038 + random() ** 2 * 0.216);
    if (crop && x / crop.scale + crop.left < 424) continue;
    if (cluster.some(l => (x - l.x) ** 2 + (y - l.y) ** 2 < ((l.size + size) * 122 + scale * 6) ** 2)) continue;
    cluster.push({ x, y, size, phase: random() * PI * 2 });
  }
  const anchor = mobile ? 0.809 : 0.401;
  const wind = (random() - 0.5) * PI;
  // Keep the near lights clear of the poem's caption. In a portrait crop
  // the water falls behind the text, so only the original shore is visible.
  const floating = mobile ? [] : [
    [0.325, 0.067], [0.397, 0.155], [0.339, 0.28], [0.427, 0.425], [0.358, 0.66],
  ].map(([u, depth]) => ({ depth, x: u + (random() - 0.5) * 0.032 }));
  yield;
  return (c: Ctx, t: number) => {
    const rise = 1 - (1 - Math.min(1, t / 2.1)) ** 3;
    const x = anchor * width + scale * (sin(t * 0.64 + wind) * 12 - (hanging ? 0 : (1 - rise) * 29));
    const y = height * (mobile ? 0.214 : 0.276) + scale *
      (hanging ? 3 * cos(1.14 * t + wind) : (1 - rise) * 193 - t * 4.7);
    const size = scale * (hanging ? 1 : 0.63 + 0.37 * rise);
    const flame = 0.9 + 0.06 * sin(t * 4.7) + 0.032 * sin(t * 9.6 + wind);
    bloom(c, width * 0.316, water - 117, width * 0.38, 398, haze);
    for (const l of cluster) {
      const a = l.x + scale * sin(0.56 * t + l.phase) * 6;
      const b = l.y - t * (5 * scale + l.size * 3);
      const gap = Math.hypot(x - a, y - b) / (size + l.size);
      if (gap <= 106) continue;
      c.save();
      c.translate(a, b);
      c.scale(l.size, l.size);
      c.rotate(sin(t * 0.43 + l.phase) * 0.14);
      c.globalAlpha = (0.53 + (1.35 * l.size) / scale) * Math.min(1, (gap - 106) / 44);
      bloom(c, 0, 43, 226, 248, "#ffa64679");
      c.drawImage(far.canvas, -80, -103, 160, 208);
      c.restore();
    }
    c.save();
    c.translate(x, y);
    c.scale(size, size);
    if (hanging) {
      stroke(c, `M${6 * sin(0.83 * t + wind)} -81L${-sin(t * 0.64 + wind) * 12} ${-y / size}`, "#44190d", 3);
    }
    c.rotate(0.078 * sin(0.83 * t + wind));
    c.globalAlpha = flame;
    bloom(c, 0, 20, 268, 272, "#ff743650");
    bloom(c, 0, 9, 140, 148, "#ff8d3977");
    c.globalAlpha = 1;
    c.drawImage(light, -80, -103, 160, 208);
    if (!hanging) {
      c.globalAlpha = .47 + .15 * sin(7.2 * t + wind) + .09 * sin(12.3 * t);
      bloom(c, 0, 60, 62, 86, "#ffbb4abf");
      bloom(c, 0, 78, 22, 25, "#fff8bdfe");
      c.globalAlpha = 1;
    }
    if (hanging) {
      c.translate(0, 81);
      c.rotate(-0.12 * sin(t * 0.8 + wind - 0.45));
      stroke(c, "M0 1V38", "#d49c45", 2);
      oval(c, 25, 4, 5, "#cc6223");
      oval(c, 36, 6, 3, "#f5be5d");
      for (let j = -5; j <= 5; j++) {
        const drift = 3 * sin(t * 1.2 + j * 0.12);
        stroke(c, `M${j} 39q0 44 ${j * 0.55 + drift} ${70 - (j % 3)}`, j % 2 ? "#981e10" : "#dc3413", 1.6);
      }
    }
    c.globalAlpha = flame * 0.57;
    bloom(c, 0, hanging ? 0 : 74, 52, 32, "#fff09f89");
    c.restore();
    if (!lotus || mobile) return;
    glimmer(c, x, water, size * 149, span, t, crest.canvas);
    for (const [i, raft] of floating.entries()) {
      const u = raft.x * width + 12 * sin(t * 0.52 + i);
      const v = water + raft.depth * span + 1.5 * cos(i + t);
      const w = (16 + 79 * raft.depth) * scale;
      // Broken, inverted petals extend into the ripples immediately below
      // each raft. Their displacement grows with distance from the waterline.
      const mirror = lotus.reflected;
      for (let j = 0; j < mirror.height; j++) {
        const f = j / mirror.height;
        const wave = sin(2.2 * t + i + j * 8.1);
        const offset = (0.03 + 0.23 * f) * wave;
        const spread = (.62 + wave * .12 - .25 * f) * w;
        c.globalAlpha = .44 * (1 - f) ** 1.7 * (.84 + .16 * wave);
        c.drawImage(mirror, 0, mirror.height - j - 1, mirror.width, 1,
          u + offset * w - spread / 2, v + w * (.68 * f + .025 * wave), spread, w * (.08 + .02 * wave));
      }
      c.globalAlpha = 1;
      glimmer(c, u, v, w, w * 1.5, t + i, crest.canvas);
      bloom(c, u, v - 0.17 * w, w, w * 0.71, "#ff5a0f69");
      c.globalAlpha = .73 + .37 * raft.depth;
      c.drawImage(raft.depth > .4 ? lotus.near : lotus.far, u - 0.5 * w, v - 0.54 * w, w, 0.6 * w);
      c.globalAlpha = 1;
      bloom(c, u, v - 0.27 * w, w * 0.22, w * 0.24, "#fff8a3a0");
    }
  };
}
