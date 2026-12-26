"use client";

import { useEffect, useLayoutEffect, useRef } from "react";
import type { Outcome } from "@/lib/game";
import { readCoins, TRIGRAMS, type TrigramName } from "@/lib/ritual/iching";
import { lotByNumber, type LotLevel } from "@/lib/ritual/lots";
import { emblem, glints } from "./sky-emblems";
import { festivalLights, type WharfCrop } from "./sky-festival";
import styles from "./pavilion.module.css";

// Zenith to horizon, distant peaks, lake and reflected light. The closer
// ridges are shared, so even the sunlit readings keep their deep ink shadows.
const palettes = {
  moon: ["#041126", "#08233e", "#194665", "#477d91", "#92b6b8", "#244761", "#79a2b3", "#437283", "#ffe5a8"],
  dawn: ["#14233b", "#714353", "#bb614e", "#f69b61", "#ffdf8b", "#76444a", "#ecad7d", "#ac5942", "#ffdb77"],
  rose: ["#1e1c38", "#69304a", "#b65c68", "#e09c89", "#f3cb9d", "#61405e", "#cb9595", "#9a5e72", "#ffdcba"],
  dusk: ["#0d1233", "#312965", "#655286", "#b77d98", "#ffcf9e", "#4a466e", "#ac8ab1", "#5a5478", "#ffd0cd"],
  pine: ["#041e29", "#0e3940", "#276267", "#4c9187", "#d0d9ad", "#23515b", "#6ab4aa", "#286569", "#fef1b0"],
  mist: ["#0b1621", "#1d2d3b", "#3f545b", "#6c8487", "#c2bfab", "#394c58", "#92afa6", "#466068", "#deebe8"],
  storm: ["#0a0c1c", "#111329", "#282742", "#4c4d72", "#9699a9", "#2c2b4a", "#6b7399", "#293c57", "#b7c7ff"],
};
type Palette = keyof typeof palettes;
type Light = "sun" | "moon" | "star" | "bolt" | "halo" | "lantern";
type Air = "petal" | "firefly" | "rain" | "snow" | "wind" | "ember" | "meteor";
type Motif = readonly [Palette, Light, Air];
type Realm = "festival" | "changes" | "tarot";

// Index order follows TAROT in src/lib/ritual/tarot.ts.
const major: Motif[] = [
  ["dawn", "sun", "wind"],
  ["dusk", "star", "ember"],
  ["moon", "moon", "snow"],
  ["rose", "sun", "petal"],
  ["dawn", "halo", "ember"],
  ["pine", "halo", "firefly"],
  ["rose", "moon", "petal"],
  ["moon", "star", "wind"],
  ["dawn", "sun", "ember"],
  ["mist", "moon", "snow"],
  ["dusk", "halo", "meteor"],
  ["pine", "sun", "snow"],
  ["mist", "halo", "wind"],
  ["moon", "halo", "wind"],
  ["pine", "moon", "firefly"],
  ["rose", "halo", "ember"],
  ["storm", "bolt", "rain"],
  ["dusk", "star", "meteor"],
  ["moon", "moon", "firefly"],
  ["dawn", "sun", "petal"],
  ["dawn", "halo", "meteor"],
  ["pine", "star", "petal"],
];
const trigrams: Record<TrigramName, Motif> = {
  乾: ["dawn", "sun", "meteor"],
  坤: ["dusk", "halo", "petal"],
  震: ["storm", "bolt", "rain"],
  巽: ["pine", "halo", "wind"],
  坎: ["moon", "moon", "rain"],
  离: ["dawn", "sun", "ember"],
  艮: ["mist", "moon", "snow"],
  兑: ["pine", "moon", "firefly"],
};
const fortune: Record<LotLevel, Motif> = {
  上上: ["dawn", "lantern", "petal"],
  上: ["rose", "lantern", "petal"],
  中: ["dusk", "lantern", "firefly"],
  下: ["pine", "lantern", "rain"],
  下下: ["moon", "lantern", "snow"],
};

function sceneFor(result: Outcome) {
  let motif: Motif, id: number;
  let realm: Realm;
  let lotLevel: LotLevel | undefined;
  let gua: TrigramName[] = [];
  if (result.method === "tarot") {
    motif = major[result.index];
    id = 100 + result.index * 2 + Number(result.reversed);
    realm = "tarot";
  } else if (result.method === "lot") {
    lotLevel = lotByNumber(result.number)!.level;
    motif = fortune[lotLevel];
    realm = "festival";
    id = result.number;
  } else {
    const { primary } = readCoins(result.lines);
    realm = "changes";
    gua = [primary.upper, primary.lower];
    const [color, light, air] = trigrams[primary.upper];
    motif = [color, light, light === "bolt" ? air : trigrams[primary.lower][2]];
    id = result.lines.reduce((n, k) => n * 4 + k - 6, 1);
  }
  const [color, light, air] = motif;
  // The Tower, Star, Moon and Sun already have their own physical sky.
  const emblemId = result.method === "tarot" && (result.index < 16 || result.index > 19) ? result.index : null;
  return {
    id,
    color,
    colors: palettes[color],
    light,
    air,
    realm,
    lotLevel,
    gua,
    emblemId,
    reverse: result.method === "tarot" && result.reversed,
  };
}
type Scene = ReturnType<typeof sceneFor>;

const W = 1920,
  H = 1080,
  level = 610,
  PI = Math.PI,
  TAU = 2 * PI;
const { sin, cos, pow } = Math;
type Ctx = CanvasRenderingContext2D;
const clip = (n: number) => Math.max(0, Math.min(1, n));
function seed(s: number) {
  return () => {
    s = (Math.imul(s, 1664525) + 1013904223) >>> 0;
    return s / 4294967296;
  };
}
const r = seed(8264),
  field = Float32Array.from({ length: 65536 }, r);
const noise = (x: number, y: number) => {
  const u = Math.floor(x),
    v = Math.floor(y),
    a = x - u,
    b = y - v;
  const f = a * a * (3 - 2 * a),
    g = b * b * (3 - 2 * b);
  const i = (u + 256 * v) & 65535;
  return (
    (field[i] * (1 - f) + field[(i + 1) & 65535] * f) * (1 - g) +
    (field[(i + 256) & 65535] * (1 - f) + field[(i + 257) & 65535] * f) * g
  );
};
function disc(c: Ctx, x: number, y: number, radius: number, col: string) {
  c.fillStyle = col;
  c.beginPath();
  c.arc(x, y, radius, 0, TAU);
  c.fill();
}
function glow(c: Ctx, x: number, y: number, w: number, h: number, color: string) {
  c.save();
  c.translate(x, y);
  c.scale(w, h);
  const g = c.createRadialGradient(0, 0, 0, 0, 0, 1);
  g.addColorStop(0, color);
  g.addColorStop(1, "transparent");
  c.fillStyle = g;
  c.fillRect(-1, -1, 2, 2);
  c.restore();
}
function vertical(c: Ctx, y0: number, y1: number, ...colors: string[]) {
  const g = c.createLinearGradient(0, y0, 0, y1);
  colors.forEach((s, i) => g.addColorStop(i / (colors.length - 1), s));
  return g;
}
function layer(w: number, h: number) {
  const a = document.createElement("canvas");
  a.width = w;
  a.height = h;
  return a;
}
let moonTex: HTMLCanvasElement[] | undefined;
function* prepareMoon() {
  if (moonTex) return;
  const a = layer(420, 420),
    c = a.getContext("2d")!,
    img = c.createImageData(420, 420);
  const basins = [
    [0.02, -0.52, 0.21],
    [-0.27, -0.33, 0.31],
    [0.25, -0.21, 0.2],
    [0.39, 0.01, 0.19],
    [0.59, 0.23, 0.12],
    [0.67, -0.21, 0.1],
    [-0.58, -0.16, 0.21],
    [-0.54, 0.09, 0.22],
    [-0.27, 0.26, 0.13],
    [-0.06, 0.27, 0.1],
    [-0.53, 0.42, 0.13],
    [0.04, -0.15, 0.12],
  ];
  const rnd = seed(90);
  for (let j = 0; j < 420; j++) {
    if (j % 6 === 0) yield;
    for (let i = 0; i < 420; i++) {
      const x = i / 209.5 - 1,
        y = j / 209.5 - 1,
        d = x * x + y * y;
      if (d > 1) continue;
      let b = 0;
      for (let k = 0; k < basins.length; k++) {
        const crater = basins[k];
        b = Math.max(b, 1 - ((crater[0] - x) ** 2 + (crater[1] - y) ** 2) / (crater[2] * crater[2]));
      }
      const structure =
        noise(8 * x + 4, 8 * y + 4) * 0.45 +
        noise(23 * x, 23 * y) * 0.28 +
        noise(51 * x, 51 * y) * 0.15 +
        noise(118 * x, 118 * y) * 0.12;
      const shadow = clip((b + (structure - 0.52) * 2.8) * 1.3);
      const v = (16 + shadow * 33 + (structure - 0.5) * 54 + rnd() * 11) * clip((1 - d) * 7);
      const at = 4 * (j * 420 + i);
      img.data[at] = 279 - v * 1.1;
      img.data[at + 1] = 264 - v * 0.78;
      img.data[at + 2] = 229 - v * 0.44;
      img.data[at + 3] = 255 * clip((1 - d) * 120);
    }
  }
  yield;
  c.putImageData(img, 0, 0);
  for (let i = 0; i < 1200; i++) {
    const x = rnd() * 415,
      y = rnd() * 415;
    if ((x - 210) ** 2 + (y - 210) ** 2 > 40100) continue;
    const a = 0.3 + pow(rnd(), 5) * 4;
    disc(c, x, y, a, "#818da82a");
    disc(c, x + 0.35, y + a * 0.24, a * 0.91, "#fffef04f");
  }
  for (let i = 0; i < 60; i++) {
    const u = rnd() * TAU,
      l = 8 + rnd() * 75;
    c.beginPath();
    c.moveTo(191, 328);
    c.lineTo(191 + l * cos(u), 328 + l * sin(u));
    c.strokeStyle = "#fffce06f";
    c.lineWidth = 0.3 + rnd();
    c.stroke();
  }
  disc(c, 191, 328, 5, "#fff9dc");
  // Prefilter the alpha at the limb together with the high-frequency crater
  // detail. On a phone the full 420 px texture can cover fewer than 60 px.
  const levels = [a];
  for (const size of [210, 105, 53, 27]) {
    const next = layer(size, size);
    next.getContext("2d")!.drawImage(levels[levels.length - 1], 0, 0, size, size);
    levels.push(next);
  }
  moonTex = levels;
}
function peak(c: Ctx, row: number, points: number[][], ink: string, base: string, rough: number, pines: number) {
  const rnd = seed(24 + row);
  c.beginPath();
  c.moveTo(0, level + 2);
  let k = 1;
  const tops: number[] = [];
  for (let x = 0; x <= W; x += 2) {
    while (x > points[k][0]) k++;
    const [x0, y0] = points[k - 1],
      [x1, y1] = points[k];
    const f = (x - x0) / (x1 - x0);
    let y = y0 + (y1 - y0) * f;
    for (let i = 0; i < 6; i++) y += (rough * (noise((x * 2 ** i) / 71, row * 27 + i * 10) - 0.5)) / pow(1.69, i);
    tops.push(y);
    c.lineTo(x, y);
  }
  c.lineTo(W, level + 2);
  c.closePath();
  c.fillStyle = vertical(c, 290, level, ink, base);
  c.fill();
  c.fillStyle = ink;
  for (let i = 0; i < tops.length; i++) {
    const x = i * 2,
      y = tops[i];
    if (y >= level || rnd() > 0.55) continue;
    const h = pines * (0.12 + rnd() ** 2);
    c.beginPath();
    c.moveTo(x - 2, y + 3);
    c.lineTo(x - 0.5, y - h);
    c.lineTo(x + 2, y + 3);
    c.fill();
  }
}
function temple(c: Ctx, x: number, y: number, s: number) {
  c.save();
  c.translate(x, y);
  c.scale(s, s);
  c.fillStyle = "#0c2331";
  c.fillRect(-19, -27, 38, 36);
  for (let k = 0; k < 3; k++) {
    const w = 40 - 7 * k,
      h = -24 - k * 22;
    c.fillStyle = "#0a1a29";
    c.fillRect(-w * 0.42, h - 19, w * 0.84, 23);
    c.beginPath();
    c.moveTo(-w, h - 10);
    c.quadraticCurveTo(-w * 0.84, h, 0, h - 22);
    c.quadraticCurveTo(w * 0.84, h, w, h - 10);
    c.quadraticCurveTo(w * 0.88, h + 2, 0, h + 1);
    c.quadraticCurveTo(-w * 0.88, h + 2, -w, h - 10);
    c.fill();
    c.fillStyle = "#ffd296";
    for (let j = -2; j < 3; j++) c.fillRect(j * 5 - 1, h + 3, 2, 5);
    glow(c, 0, h + 6, 35, 17, "#ff9f436b");
  }
  c.fillStyle = "#0a1a29";
  c.fillRect(-1, -107, 2, 34);
  disc(c, 0, -101, 2.6, "#14202e");
  c.restore();
}
function branch(c: Ctx, x: number, y: number, scale: number, angle: number, t: number) {
  c.save();
  c.translate(x, y);
  c.scale(scale, Math.abs(scale));
  c.rotate(angle + sin(t * 1.2) * 0.012);
  c.fillStyle = "#020f1b";
  c.strokeStyle = "#04111c";
  c.lineWidth = 3;
  c.beginPath();
  c.moveTo(0, 0);
  c.quadraticCurveTo(132, -23, 285, 61);
  c.quadraticCurveTo(123, -12, 0, 13);
  c.fill();
  const rnd = seed(48);
  for (let j = 0; j < 10; j++) {
    const u = j * 0.097 + 0.08,
      v = j % 3 === 0 ? -1 : 1;
    c.save();
    c.translate(285 * u, 95 * u * u - 35 * u);
    c.rotate(0.23 + v * (0.75 * rnd() + 0.32) + 0.034 * sin(1.7 * t + j));
    c.scale(1 - 0.35 * u, 1 - 0.35 * u);
    c.beginPath();
    c.moveTo(0, 0);
    c.quadraticCurveTo(45, 0, 87, 18);
    c.stroke();
    for (let i = 0; i < 4; i++) {
      c.save();
      c.translate(24 + i * 20, i * i * 2);
      c.rotate((i % 2 ? 1 : -1) * (0.28 + rnd() * 0.63));
      const l = rnd() * 90 + 68;
      c.beginPath();
      c.moveTo(0, 0);
      c.quadraticCurveTo(l * 0.52, -15, l, 41);
      c.quadraticCurveTo(l * 0.55, 15, 0, 0);
      c.fill();
      c.restore();
    }
    c.restore();
  }
  c.restore();
}

function lantern(c: Ctx, x: number, y: number, s: number, ratio: number) {
  c.save();
  c.translate(x, y);
  c.scale(s * ratio, s);
  glow(c, 0, 0, 80, 96, "#ff7b2edd");
  c.fillStyle = vertical(c, -34, 34, "#951919", "#f84023", "#ffaf52", "#ee3a11", "#81171c");
  c.beginPath();
  c.ellipse(0, 0, 28, 34, 0, 0, TAU);
  c.fill();
  c.strokeStyle = "#76120a80";
  c.lineWidth = 2;
  for (let i = -2; i <= 2; i++) {
    c.beginPath();
    c.moveTo(6 * i, -30);
    c.quadraticCurveTo(20 * i, 0, 6 * i, 30);
    c.stroke();
  }
  c.fillStyle = "#c9964f";
  c.fillRect(-14, -34, 28, 5);
  c.fillRect(-14, 29, 28, 5);
  c.fillRect(-1, 33, 2, 14);
  disc(c, 0, 46, 4, "#f5bd51");
  c.fillStyle = "#c23321";
  c.fillRect(-3, 49, 6, 16);
  c.restore();
}

// A row of lit windows on the far shore with an arch of little sky lanterns.
function market(c: Ctx, ratio: number) {
  const rnd = seed(38);
  for (let i = 0; i < 23; i++) {
    const x = i * 91,
      y = level - 35 - rnd() * 61;
    c.fillStyle = "#210f1c";
    c.fillRect(x - 48, y, 96, level - y);
    c.beginPath();
    c.moveTo(x - 62, y + 4);
    c.quadraticCurveTo(x - 30, y + 6, x, y - 26);
    c.quadraticCurveTo(x + 30, y + 6, x + 62, y + 4);
    c.quadraticCurveTo(x, y + 28, x - 62, y + 4);
    c.fill();
    for (let j = -3; j <= 3; j++) {
      c.fillStyle = rnd() > 0.3 ? "#ffbd70" : "#8a392a";
      c.fillRect(x + j * 9, y + 21, 6, 12);
    }
    glow(c, x, y + 26, 55, 32, "#ff733485");
    lantern(c, x - 40, y + 13, 0.28, 1);
    for (let j = 0; j < 30; j++) {
      c.fillStyle = "rgba(255,136,61," + rnd() * 0.48 + ")";
      c.fillRect(x + (rnd() - 0.5) * 56, level + rnd() ** 1.8 * 124, rnd() * 26, 1 + rnd());
    }
  }
  const count = ratio > 1.9 ? 6 : 10;
  const drop = ratio > 1.9 ? 114 : 146;
  const scale = Math.min(1, 1.9 / ratio);
  c.beginPath();
  c.moveTo(0, 0);
  c.quadraticCurveTo(W / 2, drop * 2, W, 0);
  c.lineWidth = 4;
  c.strokeStyle = "#250e17";
  c.stroke();
  for (let j = 0; j < count; j++) {
    const f = (j + 0.5) / count;
    const y = 4 * f * (1 - f) * drop;
    c.fillStyle = "#361522";
    c.fillRect(W * f - 1, y, 3, 36 * scale);
    lantern(c, W * f, y + 49 * scale, scale * (j % 2 ? 0.78 : 1.06), ratio);
  }
}

// Fixed landscape in a 1920 × 1080 coordinate system. Rasterize once at
// the canvas' capped output resolution. The moving light passes behind it.
function* landscape(c: Ctx, scene: Scene, ratio: number) {
  const { colors } = scene;
  const rnd = seed(749 + scene.id);
  // Compress the ridges on portrait displays. Their right-hand peaks
  // otherwise occlude the moon, which moves right to clear the reading.
  const ridgeScale = ratio > 1.65 ? 0.5 : 1;
  c.save();
  c.translate(0, level * (1 - ridgeScale));
  c.scale(1, ridgeScale);
  for (let j = 0; j < 40; j++) {
    glow(c, rnd() * 2000 - 40, 380 + rnd() * 216, 170 + 260 * rnd(), 7 + 25 * rnd(), "#f3ebd331");
  }
  yield;
  peak(
    c,
    1,
    [
      [0, 260],
      [175, 345],
      [310, 317],
      [480, 443],
      [536, 421],
      [660, 505],
      [780, 461],
      [846, 486],
      [1016, 343],
      [1100, 363],
      [1350, 187],
      [1496, 329],
      [1700, 120],
      [1920, 221],
    ],
    colors[5],
    colors[6],
    43,
    2,
  );
  yield;
  peak(
    c,
    2,
    [
      [0, 245],
      [322, 403],
      [490, 500],
      [619, 541],
      [755, 529],
      [900, 488],
      [968, 396],
      [1100, 390],
      [1325, 285],
      [1526, 350],
      [1790, 176],
      [1920, 140],
    ],
    "#173248",
    "#487891",
    38,
    5,
  );
  for (let j = 0; j < 24; j++)
    glow(c, rnd() * W, 486 + rnd() * 112, 160 + 230 * rnd(), 6 + 24 * rnd(), "#bde7ef36");
  yield;
  peak(
    c,
    3,
    [
      [0, 379],
      [120, 410],
      [298, 463],
      [500, 558],
      [638, 575],
      [800, 573],
      [1040, 445],
      [1396, 401],
      [1728, 279],
      [1920, 112],
    ],
    "#0c2131",
    "#284e64",
    22,
    10,
  );
  temple(c, 285, 459, 1.12);
  for (let j = 0; j < 14; j++)
    glow(c, rnd() * 1060, 526 + rnd() * 70, 200 + 310 * rnd(), 2 + 16 * rnd(), "#d1f8fd4c");
  yield;
  peak(
    c,
    4,
    [
      [0, 431],
      [113, 493],
      [291, 561],
      [457, 585],
      [665, 611],
      [754, 608],
      [1046, 554],
      [1190, 442],
      [1450, 381],
      [1680, 372],
      [1920, 286],
    ],
    "#061626",
    "#102f45",
    15,
    16,
  );
  for (let j = 0; j < 21; j++) {
    const a = 340 + rnd() * 164,
      b = 583 + rnd() * 17;
    glow(c, a, b, 9, 7, "#ff9a537e");
    disc(c, a, b, 1 + rnd(), "#ffdaa6");
  }
  c.restore();
  c.fillStyle = vertical(c, level, H, colors[7], "#18354b", "#0b1b33", "#020c19");
  c.fillRect(0, level, W, H - level);
  // Mirror the whole shore in one blit instead of making a copy of the
  // canvas for each of the 157 scan lines. Glints below provide the ripples.
  yield;
  c.save();
  c.translate(0, level * 2);
  c.scale(1, -1);
  c.globalAlpha = 0.39;
  c.drawImage(c.canvas, 0, 0, c.canvas.width, (c.canvas.height * level) / H, -32, 0, W + 64, level);
  c.restore();
  c.fillStyle = vertical(c, level, H, "#07304a30", "#02102a8e", "#030f1eeb");
  c.fillRect(0, level, W, H - level);
  // Without the photograph these marks also supply the wave crests used by
  // lakeLight. A tapered stroke keeps their ends soft in close reflections.
  const waves = scene.realm === "changes" ? layer(72, 16) : null;
  if (waves) {
    const ink = waves.getContext("2d")!;
    glow(ink, 36, 4, 36, 4, "#020d1d");
    glow(ink, 36, 12, 36, 4, "#76b7ce");
  }
  for (let j = 0; j < 2160; j++) {
    if (j % 540 === 0) yield;
    const h = rnd() ** 1.4;
    c.globalAlpha = rnd() * 0.24 + 0.04;
    const x = rnd() * W, y = level + 470 * h, w = 5 + rnd() * 75 * h, height = 0.3 + h * rnd() ** 2 * 3;
    if (waves) c.drawImage(waves, 0, j % 2 ? 0 : 8, 72, 8, x, y, w * 1.6, height * 2.4);
    else {
      c.fillStyle = j % 2 ? "#020d1d" : "#76b7ce";
      c.fillRect(x, y, w, height);
    }
  }
  c.globalAlpha = 1;
  if (scene.realm === "festival") {
    yield;
    market(c, ratio);
  }
}

// A low sun is brightest on the far side of the haze. Its thin amber limb
// turns into a larger, softer glow below, toward the denser air at the horizon.
function sunset(c: Ctx, r: number) {
  const bloom = c.createRadialGradient(0, 0, r * 0.91, 0, 0, r * 2.85);
  bloom.addColorStop(0, "#fff4bcbe");
  bloom.addColorStop(0.08, "#ffcc728c");
  bloom.addColorStop(0.31, "#ff984b52");
  bloom.addColorStop(1, "#e7793700");
  c.fillStyle = bloom;
  c.fillRect(-3 * r, -3 * r, 6 * r, 6 * r);
  glow(c, 0, r * 0.68, r * 4.4, r * 0.9, "#ffc26b4a");
  const disk = c.createRadialGradient(-r * 0.13, -r * 0.27, r * 0.05, 0, 0, r);
  disk.addColorStop(0, "#fffffb");
  disk.addColorStop(0.66, "#fffdda");
  disk.addColorStop(0.94, "#ffeb99");
  disk.addColorStop(1, "#ffcb74");
  c.beginPath();
  c.arc(0, 0, r, 0, TAU);
  c.fillStyle = disk;
  c.fill();
  c.fillStyle = vertical(c, -r, r, "#fffff3ad", "#ffffef22", "#ffc53520", "#f4802cc2");
  c.fill();
}

// Two small strips of backlit cloud, generated once in idle slices. Wind
// carries them across the light at different speeds; the scenery stays cached.
let warmMist: HTMLCanvasElement | undefined;
function* prepareMist() {
  if (warmMist) return;
  const w = 320,
    h = 94;
  const strip = layer(w, h);
  const ctx = strip.getContext("2d")!;
  const pixels = ctx.createImageData(w, h);
  const prev = new Float32Array(w);
  for (let j = 0; j < h; j++) {
    if (j % 6 === 0) yield;
    const y = j / h;
    for (let i = 0; i < w; i++) {
      const x = i / w;
      const v = y + 0.08 * noise(x * 6, 0.4) - 0.075 * x;
      const f =
        noise(x * 9, v * 8) * 0.48 +
        noise(x * 18, v * 24) * 0.28 +
        noise(x * 36, v * 40) * 0.16 +
        noise(x * 98, v * 86) * 0.08;
      const band = Math.exp(-(((v - 0.43) / 0.098) ** 2)) + 0.74 * Math.exp(-(((v - 0.72) / 0.135) ** 2));
      const density = clip((f + band * 0.46 - 0.64) * 2.65);
      const rim = clip((density - prev[i]) * 3.1 + 0.12);
      prev[i] = density;
      const fade = clip(1.25 - Math.abs(x - 0.5) * 2.5) * Math.sin(PI * y);
      const p = (j * w + i) * 4;
      pixels.data[p] = 108 + 148 * rim;
      pixels.data[p + 1] = 78 + 111 * rim;
      pixels.data[p + 2] = 85 + 43 * rim;
      pixels.data[p + 3] = 170 * density * fade;
    }
  }
  ctx.putImageData(pixels, 0, 0);
  warmMist = strip;
}

function source(c: Ctx, scene: Scene, x: number, y: number, R: number, ratio: number) {
  const tint = scene.colors[8];
  c.save();
  c.translate(x, y);
  c.scale(ratio, 1);
  if (scene.emblemId !== null) glow(c, 0, 0, R * 2.2, R * 2.2, "#050b22da");
  glow(c, 0, 0, R * 4.6, R * 4.6, tint + "28");
  glow(c, 0, 0, R * 1.7, R * 1.7, tint + "78");
  if (scene.emblemId !== null) {
    emblem(c, scene.emblemId, R);
  } else if (scene.light === "moon") {
    glow(c, 0, 0, R * 1.32, R * 1.32, "#fffbc2d4");
    const diameter = R * 2 * c.canvas.height / H;
    const levels = moonTex!;
    let level = 0;
    while (level + 1 < levels.length && levels[level].width > 1.65 * diameter) level++;
    c.drawImage(levels[level], -R, -R, R * 2, R * 2);
  } else if (scene.light === "sun") {
    sunset(c, R);
  } else if (scene.light === "star") {
    // One blue-white central star and seven small companions, as on the card.
    glow(c, 0, 0, 1.52 * R, 1.52 * R, "#9ccaffb8");
    stellarPoint(c, 0, 0, R * 0.1, "#e6f6ff");
    c.save();
    c.scale(R / 100, R / 100);
    c.fillStyle = "#fffee3";
    c.fill(new Path2D("M0 -106 Q4 -5 80 0 Q4 5 0 106 Q-4 5 -80 0 Q-4 -5 0 -106Z"));
    c.restore();
    c.rotate(PI / 4);
    stellarPoint(c, 0, 0, R * 0.046, "#fff3be");
    for (let i = 0; i < 7; i++) {
      const a = i * 0.9 + sin(i) * 0.27;
      const r = (0.66 + 0.31 * cos(i * 3.4)) * R;
      stellarPoint(c, cos(a) * r, sin(a) * r, R * (0.023 + (i % 3) * 0.008), i % 2 ? "#dbdeff" : "#ffe1b9");
    }
  } else if (scene.light === "halo") {
    c.strokeStyle = tint + "ad";
    c.lineWidth = 2.5;
    const rings = scene.realm === "changes" ? [0.82, 1] : [0.9, 1, 1.3];
    for (const size of rings) {
      c.beginPath();
      c.arc(0, 0, R * size, 0, TAU);
      c.stroke();
    }
    for (let i = 0; i < 8; i++) {
      disc(c, 0, -R * rings[rings.length - 1], R * 0.025, "#fff8df");
      c.rotate(PI / 4);
    }
    sunset(c, R * 0.54);
  }
  c.restore();
}

function sky(c: Ctx, scene: Scene) {
  const { colors, light } = scene;
  c.fillStyle = vertical(c, 0, level, ...colors.slice(0, 5));
  c.fillRect(0, 0, W, level);
  if (light !== "sun") {
    const rnd = seed(2302 + scene.id);
    for (let j = 0; j < 325; j++) {
      const sx = rnd() * W,
        sy = rnd() * 556,
        sz = rnd() ** 5 * 2 + 0.38;
      c.globalAlpha = (0.25 + 0.61 * rnd()) * clip(1 - sy / 540);
      disc(c, sx, sy, sz, "#feeed1");
      if (sz > 2.19) {
        glow(c, sx, sy, sz * 6, sz * 6, "#b4dafaaa");
        c.fillStyle = "#faf7e5";
        c.fillRect(sx - 0.43, sy - 7, 1, 14);
        c.fillRect(sx - 5, sy - 0.42, 10, 1);
      }
    }
    c.globalAlpha = 1;
  }
}

function lightning(c: Ctx, x: number, t: number, height: number) {
  const beat = t % 8;
  // One long soft glow, no strobing and no intensity change across the text.
  const bright = Math.max(0, 1 - Math.abs(beat - 1.2) * 1.6);
  const rnd = seed(831 + Math.floor(t / 8));
  glow(c, x, 212, 340, 415, "rgba(166,186,255," + (0.09 + 0.38 * bright) + ")");
  // Build the trunk from the tower tip upwards so it always connects.
  c.save();
  c.lineJoin = "round";
  let px = x,
    py = height;
  const path = new Path2D();
  path.moveTo(px, py);
  for (let i = 0; i < 37; i++) {
    px += 43 * (rnd() - 0.55);
    py -= height / 36;
    path.lineTo(px, py);
    if (i % 8 !== 2) continue;
    c.beginPath();
    c.moveTo(px, py);
    let side = px;
    for (let j = 1; j < 11; j++) {
      side += (i % 16 === 2 ? 1 : -1) * (rnd() * 32 - 4);
      c.lineTo(side, py + j * height * 0.024);
    }
    c.lineWidth = 1.8;
    c.strokeStyle = "rgba(178,208,255," + (0.12 + 0.58 * bright) + ")";
    c.stroke();
  }
  for (const width of [18, 7, 2.5]) {
    c.lineWidth = width;
    c.strokeStyle = "rgba(222,239,255," + ((0.27 + 0.65 * bright) * 2.5) / width + ")";
    c.stroke(path);
  }
  glow(c, x, height, 20, 26, "#dbf7ffd4");
  c.restore();
}

// Sample the existing water once per crop. A bright crest with
// darker water either side can catch the moving light. A flat patch of mist
// or the smooth underside of a wave should never acquire a second reflection.
function* lakeLight(
  coast: HTMLCanvasElement,
  scene: Scene,
  waterScale: number,
  axis: number,
  radius: number,
  mobile: boolean,
) {
  const span = (H - level) * waterScale;
  const reach = radius * 4.8;
  const start = Math.max(0, axis - reach);
  const width = Math.min(W, axis + reach) - start;
  const w = Math.max(1, Math.min(560, Math.round(coast.width * width / W)));
  const h = Math.max(1, Math.min(320, Math.round(coast.height * span / H)));
  const sheen = layer(w, h);
  const sheet = sheen.getContext("2d", { willReadFrequently: true })!;
  sheet.drawImage(
    coast,
    (coast.width * start) / W,
    coast.height * (1 - span / H),
    (coast.width * width) / W,
    (coast.height * span) / H,
    0, 0, w, h,
  );
  const source = sheet.getImageData(0, 0, w, h).data;
  const mask = sheet.createImageData(w, h);
  const sun = scene.light === "sun";
  const tint = sun ? "#ffc579" : scene.colors[8];
  const rgb = parseInt(tint.slice(1), 16);
  for (let y = 0; y < h; y++) {
    if (y % 32 === 0) yield;
    const depth = y / h;
    const spread = radius * (1.65 + depth * 2.75);
    const offset = Math.max(1, Math.round(h * (0.005 + 0.023 * depth)));
    const above = Math.min(y, offset) * w * 4;
    const below = Math.min(h - y - 1, offset) * w * 4;
    for (let i = 0; i < w; i++) {
      const p = (w * y + i) * 4;
      const u = (start + (width * i) / w - axis) / spread;
      // Green closely tracks luminance here, even under the sky's warm and cool tints.
      const value = source[p + 1];
      const relief = value - 0.5 * (source[p + 1 - above] + source[p + 1 + below]);
      const crest = clip((relief - 1) / 52);
      const light = clip((value - 52) / 145);
      const weight = clip(1 - u * u) ** 2 * clip(depth * 18);
      mask.data[p] = rgb >> 16;
      mask.data[p + 1] = (rgb >> 8) & 255;
      mask.data[p + 2] = rgb & 255;
      mask.data[p + 3] = weight * (205 * crest + 72 * light * light);
    }
  }
  sheet.putImageData(mask, 0, 0);

  // Vary neighbouring crests together. Nearer waves are broader and travel
  // further across the surface. No readback, noise buffers or new paths per frame.
  return (c: Ctx, t: number, x: number, size: number) => {
    const flash = scene.light === "bolt" ? clip(1 - Math.abs((t % 8) - 1.2) * 1.6) : 0;
    const energy = (mobile ? 0.38 : 1) * (sun ? 1 : scene.light === "bolt" ? 0.38 + flash * 0.62 : 0.78);
    c.globalAlpha = energy;
    glow(c, x, H - span * 0.66, size * 3.8, span * 0.89, tint + "37");
    for (let j = 0; j < h; j += 2) {
      const depth = j / h;
      const phase = (86 * depth) / (0.6 + depth) - t * 2.4;
      const wave = 0.57 * sin(phase) + 0.43 * sin(phase * 1.74 + t * 0.85);
      const shift = radius * depth * (0.13 * wave + 0.064 * sin(t * 1.3 + depth * 57));
      c.globalAlpha = energy * (size / radius) * (0.6 + 0.4 * wave);
      c.drawImage(sheen, 0, j, w, 2, start + shift, H - span + depth * span, width, (2 * span) / h);
    }
  };
}

// Real upper and lower trigrams sit opposite each other along the rim.
function dial(c: Ctx, scene: Scene, x: number, y: number, radius: number, ratio: number) {
  c.save();
  c.translate(x, y);
  c.scale((radius * ratio) / 120, radius / 120);
  const brass = c.createLinearGradient(-148, -148, 148, 148);
  brass.addColorStop(0, "#b8855b97");
  brass.addColorStop(0.26, "#fff0bfde");
  brass.addColorStop(0.59, "#dac19777");
  brass.addColorStop(1, "#f8dea1cb");
  c.strokeStyle = brass;
  for (const r of [143, 191, 198]) {
    c.lineWidth = 1.4;
    c.beginPath();
    c.arc(0, 0, r, 0, TAU);
    c.stroke();
  }
  for (let i = 0; i < 72; i++) {
    c.rotate(TAU / 72);
    c.fillStyle = "#ebdb9ca0";
    c.fillRect(-1, 188, 2, i % 3 === 0 ? 11 : 5);
  }
  for (let i = 0; i < 2; i++) {
    const sign = i ? 1 : -1;
    c.fillStyle = "#fff0bc";
    const lines = TRIGRAMS[scene.gua[i]].lines;
    lines.forEach((solid, n) => {
      const pos = sign * 168 + (1 - n) * 12 - 4;
      if (solid) c.fillRect(-32, pos, 64, 8);
      else {
        c.fillRect(-32, pos, 26, 8);
        c.fillRect(6, pos, 26, 8);
      }
    });
  }
  c.restore();
}

function air(c: Ctx, scene: Scene, t: number, ratio: number) {
  const rnd = seed(530 + scene.id);
  const direction = scene.reverse ? -1 : 1;
  const { air } = scene;
  if (air === "meteor") {
    for (let i = 0; i < 3; i++) {
      const k = ((t + i * 2.47) % 7) / 1.6;
      if (k > 1) continue;
      const x = 480 + i * 375 - k * 286,
        y = 20 + k * 294;
      const tail = c.createLinearGradient(x, y, x + 150, y - 150);
      tail.addColorStop(0, "#ffe2b2");
      tail.addColorStop(1, "#ffe2b200");
      c.globalAlpha = sin(k * PI);
      c.strokeStyle = tail;
      c.lineWidth = 2;
      c.beginPath();
      c.moveTo(x, y);
      c.lineTo(x + 150, y - 150);
      c.stroke();
      glow(c, x, y, 11, 11, "#ffdd99ce");
    }
  }
  const celestial = scene.realm === "tarot";
  const count = air === "rain" ? 240
    : celestial && (air === "wind" || air === "petal") ? 24
    : air === "petal" ? 38 : 73;
  for (let i = 0; i < count; i++) {
    const u = rnd() * W,
      v = rnd() * (H + 80),
      n = rnd(),
      phase = rnd() * TAU,
      sway = sin(t * 1.4 + phase);
    const speed = air === "rain" ? 690 : air === "wind" ? 39 : 58;
    const dx = air === "rain" ? -139 : air === "wind" ? 145 : 32;
    const x = ((u + W + ((dx * t * direction * (n + 0.65)) % W)) % W) + 21 * sway;
    const y = ((v + speed * t * (0.55 + n)) % (H + 80)) - 40;
    c.globalAlpha = 0.35 + 0.46 * n;
    if (air === "rain") {
      c.strokeStyle = "#cee2ff60";
      c.lineWidth = 1 + n;
      c.beginPath();
      c.moveTo(x, y);
      c.lineTo(x + direction * 4 * n, y - 18 * n - 5);
      c.stroke();
    } else if (air === "petal" || air === "wind") {
      c.save();
      c.translate(x, y);
      if (celestial) {
        c.scale(0.56, 0.56);
        c.globalAlpha *= 0.65;
      }
      c.scale(ratio * (0.47 + n), 0.48 + n);
      c.rotate(phase + t * (air === "wind" ? 3 : 1.4));
      const tilt = sin(phase + t * (1.8 + n * 2.2));
      c.scale(1, .16 + .82 * Math.abs(tilt));
      const leaf = air === "wind";
      c.fillStyle = leaf ? (celestial ? "#e8e6ff" : "#bddc9a") : i % 2 ? "#ffe3c6" : "#ffb4a4";
      c.beginPath();
      c.moveTo(-10, 0);
      c.bezierCurveTo(-6, -5, 2, -7, 10, -2);
      c.quadraticCurveTo(-3, 8, -10, 0);
      c.fill();
      c.globalAlpha *= .26 + .4 * tilt * tilt;
      c.fillStyle = tilt < 0 ? "#fff8cb" : leaf ? "#617957" : "#cf7660";
      c.beginPath();
      c.moveTo(-10, 0);
      c.quadraticCurveTo(-2, 2, 10, -2);
      c.quadraticCurveTo(-3, 8, -10, 0);
      c.fill();
      c.restore();
    } else if (air === "snow") {
      disc(c, x, y, 0.88 + n * 2.6, "#f7f9ff");
    } else {
      const fy = air === "ember" ? H - y : (v + H * 2 - ((t * 18 * (n + 0.5)) % H)) % H;
      c.globalAlpha = (0.5 + 0.39 * sin(i + t * 1.7)) * (x > 980 ? 0.55 : 1);
      glow(c, x, fy, 9, 9, air === "ember" ? "#ff6618df" : "#ffcc679b");
      disc(c, x, fy, 0.8 + n * 1.6, air === "ember" ? "#ffab58" : "#ffe8b5");
    }
  }
  c.globalAlpha = 1;
}

type Attach = (canvas: HTMLCanvasElement, c: Ctx) => (seconds: number) => void;

// Reflected starlight, hydrogen glow and the hot core of each of Yuejian's skies.
const spectra: Record<Palette, readonly [number[], number[], number[]]> = {
  moon: [[40, 83, 180], [122, 89, 163], [149, 216, 255]],
  dawn: [[56, 65, 138], [194, 96, 51], [255, 211, 122]],
  rose: [[67, 69, 157], [189, 66, 121], [255, 175, 132]],
  dusk: [[45, 73, 171], [132, 66, 180], [219, 181, 234]],
  pine: [[30, 85, 139], [37, 154, 151], [235, 203, 148]],
  mist: [[43, 69, 130], [88, 114, 136], [194, 198, 195]],
  storm: [[42, 60, 146], [94, 61, 119], [149, 153, 251]],
};

// A warped band of ionised gas with a colder, opaque dust lane in front.
// Compute the diffuse light once in small row batches. Points of light are
// drawn at native resolution below so soft gas never softens the stars.
function* nebula(c: Ctx, scene: Scene, mobile: boolean) {
  const rnd = seed(scene.id * 919);
  const [blue, gas, core] = spectra[scene.color];
  const spanX = mobile ? 1 : 0.72;
  const spanY = mobile ? 0.79 : 1;
  const w = Math.min(mobile ? 310 : 508, Math.ceil(c.canvas.width * spanX));
  const h = Math.min(mobile ? 389 : 337, Math.ceil(c.canvas.height * spanY));
  const dust = layer(w, h);
  const ctx = dust.getContext("2d")!;
  const pixels = ctx.createImageData(w, h);
  const offset = scene.id * 1.53;
  const form = Math.floor(scene.id / 2) % 4;
  const bend = 0.07 + rnd() * 0.17;
  const phase = rnd() * TAU;
  const radius = 0.76 + rnd() * 0.42;
  for (let j = 0; j < h; j++) {
    if (j % 4 === 0) yield;
    const v = j / h;
    const curve = bend * sin(v * 5.2 + phase);
    // Choose a rising stream, descending stream, shell or broken arch.
    const spine = form === 0 ? 0.75 - v * 0.78 + curve : form === 1 ? 0.04 + v * 0.78 + curve : 0;
    for (let i = 0; i < w; i++) {
      const u = i / w;
      const a = 4.6 * u + offset;
      const b = 4.1 * v + offset * 0.36;
      const cloud = noise(a, b);
      const curl = noise(b + 4.7, a + 2.6);
      const x = a + curl * 0.81;
      const y = b + cloud * 0.74;
      const mid = noise(x * 3.7, y * 3.7);
      const fine = noise(x * 9.5 + mid, y * 9.5 + mid);
      const pore = noise(x * 29, y * 29);
      const grain = rnd() - 0.5;
      const detail = 0.48 * mid + 0.27 * fine + 0.16 * pore + 0.09 * noise(a * 70, b * 70);
      const warp = 0.19 * (cloud - 0.5) + 0.25 * (detail - 0.5);
      const axis = form < 2
        ? u - spine
        : form === 2
          ? Math.sqrt((u - 0.33) ** 2 + ((v - 0.49) * 0.76) ** 2) - 0.31
          : v - 0.85 + 0.61 * sin(u * 4.2 + 0.24) + curve;
      const d = (axis + warp) * radius;
      const band = 1 / (1 + 33 * d * d);
      const veil = clip((0.63 * detail + 0.37 * curl - 0.33) * 3.5);
      const emission = clip((detail * 0.55 + cloud * 0.45 - 0.3) * 3.1);
      const fissure = d - 0.04 + 0.16 * (curl - 0.5) + 0.09 * (fine - 0.5);
      const shadow = clip(1 - Math.abs(fissure) * 14 + (0.48 - pore) * 0.41);
      const haze = (0.22 + 0.56 * veil) * (0.21 + 0.79 * band);
      const plume = band * emission * emission * (0.26 + 0.53 * veil);
      const sparks = clip((emission + veil - 1.35) * 1.63);
      const heart = sparks * (0.5 + 0.23 * grain) / (1 + 240 * d * d);
      const fade = clip((1 - u) * 2.8) * (mobile ? clip((1 - v) * 3) : 1);
      const light = fade * (1 - 0.67 * shadow);
      const at = (w * j + i) * 4;
      for (let k = 0; k < 3; k++) {
        const value = haze * blue[k] + plume * gas[k] + heart * core[k];
        pixels.data[at + k] = 4 + 5 * k * k + light * (value * 0.82 + grain * (4 + value * 0.14));
      }
      pixels.data[at + 3] = 255;
    }
  }
  ctx.putImageData(pixels, 0, 0);
  yield;
  c.fillStyle = "#040918";
  c.fillRect(0, 0, W, H);
  c.drawImage(dust, 0, 0, W * spanX, H * spanY);
  dust.width = 1;
  return { w, h, spanX, spanY, pixels: pixels.data };
}

function stellarPoint(c: Ctx, x: number, y: number, radius: number, color: string) {
  glow(c, x, y, 7 * radius, 7 * radius, color + "49");
  glow(c, x, y, 2.3 * radius, 2.3 * radius, color + "8d");
  if (radius > 1.65) {
    glow(c, x, y, 10 * radius, 0.54 * radius, color + "b0");
    glow(c, x, y, 0.59 * radius, 13 * radius, color + "8d");
  }
  disc(c, x, y, radius * 0.69, "#fffdf1");
}

function* constellations(c: Ctx, scene: Scene, ratio: number, mobile: boolean) {
  const rnd = seed(17 * scene.id);
  const { w, h, spanX, spanY, pixels } = yield* nebula(c, scene, mobile);
  const points = mobile ? 2700 : 7300;
  const colors = ["#fff4ef", "#c7d8ff", "#ffd9b1", "#acddff"];
  c.save();
  c.scale(ratio, 1);
  const width = (W * spanX) / ratio;
  for (let i = 0; i < points; i++) {
    if (i % 350 === 0) yield;
    const u = rnd(), v = rnd();
    const index = (Math.floor(v * h) * w + Math.floor(u * w)) * 4;
    const flux = (pixels[index] + pixels[index + 1] + pixels[index + 2]) / 460;
    const fade = clip((1 - u) * 3.3) * (mobile ? clip((1 - v) * 4) : 1);
    const size = rnd() ** 6;
    const x = width * u, y = H * spanY * v;
    c.globalAlpha = fade * clip((0.12 + rnd() * 0.45 + size * 0.3) * (0.56 + flux * 2.82));
    const color = colors[i % 4];
    if (i % 103 === 0) stellarPoint(c, x, y, 0.84 + rnd() ** 3 * 2.46, color);
    else {
      const r = 0.64 + size * 1.31;
      c.fillStyle = color;
      c.fillRect(x, y, r, r);
    }
  }
  c.restore();
}

function* starField(
  scene: Scene, pixelW: number, pixelH: number, targetX: number, targetY: number,
  radius: number, ratio: number, mobile: boolean,
): Generator<void, Attach> {
  const field = layer(pixelW, pixelH);
  const bank = field.getContext("2d")!;
  bank.setTransform(pixelW / W, 0, 0, pixelH / H, 0, 0);
  yield* constellations(bank, scene, ratio, mobile);
  const tower = scene.light === "bolt";
  const isSun = scene.light === "sun" && scene.emblemId === null;
  if (scene.light === "moon" && scene.emblemId === null) yield* prepareMoon();
  if (tower || isSun) yield* prepareMist();
  yield;
  const starRadius = mobile ? Math.min(215, 612 / ratio) : Math.min(322, 468 / ratio);
  const cx = W * (mobile ? 0.39 : 0.209);
  const cy = H * (mobile ? 0.24 : 0.49);
  const random = seed(scene.id * 812);
  // Short arcs of a long exposure, centred behind the card. The fixed
  // streaks are baked, only a handful of bright points drift along them.
  const paths = Array.from({ length: mobile ? 48 : 94 }, () => ({
    r: starRadius * (0.84 + random() * 1.1),
    start: random() * TAU,
    len: 0.066 + random() ** 3 * 1.28,
  }));
  bank.save();
  bank.translate(cx, cy);
  bank.scale(ratio, 1);
  paths.forEach(({ r, start, len }, i) => {
    bank.beginPath();
    bank.arc(0, 0, r, start, start + len);
    bank.lineWidth = 0.55 + 0.75 * random();
    bank.strokeStyle = i % 3 === 0 ? "#ffda9d4a" : "#ccdfff2f";
    bank.stroke();
  });
  bank.restore();
  if (tower) {
    bank.save();
    bank.translate(targetX, targetY + radius * 0.93);
    bank.scale(ratio * radius / 57, radius / 57);
    glow(bank, 0, -53, 136, 153, "#7ca7eece");
    glow(bank, 0, -81, 68, 77, "#dceeffb5");
    temple(bank, 0, 0, 1);
    bank.beginPath();
    bank.moveTo(-41, 7);
    bank.lineTo(48, 7);
    bank.lineTo(7, 63);
    bank.lineTo(-19, 34);
    bank.fillStyle = vertical(bank, 6, 47, "#0c2331", "#07132d00");
    bank.fill();
    bank.drawImage(warmMist!, -244, -24, 356, 90);
    bank.drawImage(warmMist!, -193, -33, 416, 96);
    bank.restore();
  }
  // Reuse the five star shapes along the orbits. Their positions and
  // brightness still follow the clock, independent of display refresh rate.
  const stars = Array.from({ length: 5 }, (_, i) => {
    const point = layer(96, 96);
    const ctx = point.getContext("2d")!;
    ctx.scale(1.5, 1.5);
    stellarPoint(ctx, 32, 32, 1.2 + 0.24 * i, scene.colors[8]);
    return point;
  });
  return (canvas, c) => {
    canvas.width = pixelW;
    canvas.height = pixelH;
    c.setTransform(pixelW / W, 0, 0, pixelH / H, 0, 0);
    let fixed = false;
    return (t) => {
      const k = 1 - (1 - clip(t / 1.55)) ** 3;
      const x = targetX;
      const y = targetY + (1 - k) * radius * 1.57;
      const R = radius * (0.32 + 0.68 * k);
      if (!fixed && k === 1) {
        if (!tower) source(bank, scene, x, y, R, ratio);
        fixed = true;
      }
      c.drawImage(field, 0, 0, W, H);
      if (!fixed && !tower) source(c, scene, x, y, R, ratio);
      if (tower) lightning(c, targetX, t, targetY - radius * 0.94);
      if (isSun) c.drawImage(warmMist!, x - 3.7 * ratio * R, y - R * 0.4, 7.7 * ratio * R, R * 2.15);
      c.save();
      c.translate(cx, cy);
      c.scale(ratio, 1);
      for (let i = 0; i < 12; i++) {
        const { r, start, len } = paths[i];
        const angle = start + len * (0.5 + 0.48 * sin(t * 0.37 + i));
        c.globalAlpha = 0.51 + 0.38 * sin(i * 16 + t * 1.3);
        c.drawImage(stars[i % stars.length], cos(angle) * r - 32, sin(angle) * r - 32, 64, 64);
      }
      c.restore();
      glints(c, scene.emblemId, t, x, y, R, ratio);
      air(c, scene, t, ratio);
    };
  };
}

function readingTime(elapsed: number) {
  const tail = Math.min(14, Math.max(0, elapsed - 6));
  return Math.min(elapsed, 6) + tail * (1 - tail / 28);
}

// The shore is a static background plate. The light, its changing reflection,
// the actual six lines, drifting petals and card-specific motions render separately.
function environment(scene: Scene) {
  if (scene.realm === "festival") return "festival";
  if (scene.realm === "changes") return "lake";
  return null;
}

function* prepare(
  scene: Scene,
  width: number,
  height: number,
  plate?: HTMLImageElement,
  paper?: HTMLImageElement,
): Generator<void, Attach> {
  const density = Math.min(devicePixelRatio, 1.65, 1920 / width, 1440 / height);
  const pixelW = Math.max(1, Math.round(width * density));
  const pixelH = Math.max(1, Math.round(height * density));
  const mobile = width <= 790 || width / height <= 1.05;
  const ratio = ((W / Math.max(1, width)) * height) / H;
  // At desktop widths the text column begins at 48.3%. Allow for the
  // dial's outermost ticks (199/120 of the orb radius) as well as its glow.
  const isDial = scene.realm === "changes";
  const portraitCard = scene.realm === "tarot" && width / height <= 1.05;
  const targetX = W * (portraitCard ? 0.717 : mobile ? (isDial ? 0.844 : 0.81) : isDial ? 0.399 : 0.397);
  const targetY = portraitCard
    ? H * (68 + Math.min(width * 0.12, height * 0.063)) / height
    : mobile ? H * 0.206 : scene.light === "sun" ? 368 : 284;
  // Keep the outer spokes and trigrams clear of the card and the text column.
  const margin = isDial ? (mobile ? 0.56 : 0.61) : 0.72;
  const radius = (mobile ? Math.min(121, 226 / ratio) : Math.min(122, 137 / ratio)) * margin;
  if (scene.realm === "tarot") {
    return yield* starField(scene, pixelW, pixelH, targetX, targetY, radius, ratio, mobile);
  }
  const mistSize =
    plate && scene.emblemId === null && (scene.light === "sun" || scene.light === "halo")
      ? radius * (scene.light === "halo" ? 0.54 : 1)
      : 0;
  const cloudOffset = ((scene.id % 17) - 8) * 0.08;
  if (mistSize) yield* prepareMist();
  const coast = layer(pixelW, pixelH);
  const bank = coast.getContext("2d")!;
  let waterScale = 1;
  let crop: WharfCrop | undefined;

  bank.setTransform(pixelW / W, 0, 0, pixelH / H, 0, 0);
  if (plate) {
    const sx = plate.naturalWidth,
      sy = plate.naturalHeight;
    // Crop rather than stretching the round lanterns or the lake on portrait phones.
    // Keep the horizon near the actual waterline as the device rotates.
    const scale = Math.max(width / sx, height / sy);
    const sw = width / scale,
      sh = height / scale;
    const left = (sx - sw) * (mobile ? (scene.realm === "festival" ? 0.14 : 0.3) : 0.38),
      top = (sy - sh) * 0.62;
    if (scene.realm === "festival") crop = { image: plate, left, top, scale: H / sh };
    else {
      const waterline = ((sy * 0.636 - top) / sh) * H;
      waterScale = Math.max(0.1, (H - waterline) / (H - level));
    }
    bank.drawImage(plate, left, top, sw, sh, 0, 0, W, H);
    bank.fillStyle = vertical(
      bank,
      0,
      H,
      scene.colors[0] + "4d",
      scene.colors[2] + "3d",
      scene.colors[4] + "12",
      "#030e208a",
    );
    bank.fillRect(0, 0, W, H);
    yield;
  } else {
    if (scene.realm === "festival") sky(bank, scene);
    yield* landscape(bank, scene, ratio);
  }
  const lamps = scene.lotLevel ? yield* festivalLights(scene.lotLevel, scene.id, W / ratio, H, mobile, crop, paper) : null;
  const reflection = isDial ? yield* lakeLight(coast, scene, waterScale, targetX, radius * ratio, mobile) : null;
  if (scene.light === "moon" && scene.emblemId === null) yield* prepareMoon();
  yield;
  // Stars, mist and mountain ridges need no redraw while the moon rises.
  let skyPlate: HTMLCanvasElement | null = null;
  if (!lamps) {
    skyPlate = layer(pixelW, Math.ceil((pixelH * level) / H));
    const horizon = skyPlate.getContext("2d")!;
    horizon.setTransform(pixelW / W, 0, 0, skyPlate.height / level, 0, 0);
    sky(horizon, scene);
    if (plate) {
      horizon.globalCompositeOperation = "destination-in";
      horizon.fillStyle = vertical(horizon, 0, level, "#000", "#000", "#0000");
      horizon.fillRect(0, 0, W, level);
    }
  }
  return (canvas, c) => {
    canvas.width = pixelW;
    canvas.height = pixelH;
    c.setTransform(pixelW / W, 0, 0, pixelH / H, 0, 0);
    return (elapsed: number) => {
      const t = readingTime(elapsed);
      const k = 1 - (1 - clip(t / 1.55)) ** 3;
      // Clear the title before it fades in, then let the dial finish rising.
      const progressX = isDial ? 1 - (1 - k) ** 2 : k;
      const x = W * 0.5 + (targetX - W * 0.5) * progressX,
        y = (1 - k) * (scene.light === "sun" ? 538 : 410) + targetY * k;
      const R = radius * (0.32 + 0.68 * k);
      if (skyPlate) {
        if (plate) {
          c.drawImage(coast, 0, 0, W, H);
          c.globalAlpha = 0.27;
          c.globalCompositeOperation = "screen";
          c.drawImage(skyPlate, 0, 0, W, level);
          c.globalAlpha = 1;
          c.globalCompositeOperation = "source-over";
        } else c.drawImage(skyPlate, 0, 0, W, level);
        source(c, scene, x, y, R, ratio);
        if (!plate) c.drawImage(coast, 0, 0, W, H);
        if (mistSize) {
          // Haze on the distant ridge, below the vertical path of the moving sun.
          glow(c, targetX, targetY + mistSize, 3.7 * mistSize * ratio, mistSize * 0.82, "#ffb57049");
          c.drawImage(
            warmMist!,
            targetX - (4.1 + cloudOffset) * mistSize * ratio,
            targetY - 0.82 * mistSize,
            8 * mistSize * ratio,
            mistSize * 2.82,
          );
        }
        if (isDial) dial(c, scene, x, y, R, ratio);
        if (k === 1) {
          // Reuse this single backing layer as a cached sky + mountain vista.
          bank.drawImage(canvas, 0, 0, W, H);
          skyPlate.width = 1;
          skyPlate = null;
        }
      } else c.drawImage(coast, 0, 0, W, H);
      if (mistSize) {
        c.save();
        c.globalAlpha = 0.75;
        c.drawImage(
          warmMist!,
          targetX - (3.68 - cloudOffset - t * 0.074) * mistSize * ratio,
          targetY - 0.13 * mistSize,
          6.6 * mistSize * ratio,
          mistSize * 1.74,
        );
        c.globalAlpha = 0.4;
        c.drawImage(
          warmMist!,
          targetX - 6 * mistSize * ratio - t * 2.2,
          targetY - 0.97 * mistSize,
          10 * mistSize * ratio,
          mistSize * 1.5,
        );
        c.restore();
      }
      glints(c, scene.emblemId, t, x, y, R, ratio);
      if (scene.light === "bolt") lightning(c, targetX, t, 410);
      c.save();
      if (lamps) {
        c.scale(ratio, 1);
        lamps(c, t);
      } else reflection?.(c, t, x, R * ratio);
      c.restore();
      air(c, scene, t, ratio);
      if (!plate && scene.realm !== "festival") {
        branch(c, -45, 49, 1.05, 0.07, t);
        branch(c, -33, 185, 0.63, 0.08, t);
        branch(c, 1974, 5, -0.98, -0.23, t);
        branch(c, 1917, 81, -0.67, -0.5, t);
      }
    };
  };
}

// Each preparation belongs to one viewport and one reading. A mounted Sky
// takes ownership of the task, including any rows of noise already computed.
function prepareJob(scene: Scene, width: number, height: number) {
  let iterator: ReturnType<typeof prepare> | undefined;
  const imageName = environment(scene);
  let plate: HTMLImageElement | undefined, paper: HTMLImageElement | undefined;
  const deadline = performance.now() + 180;
  let decoding = 0;
  function load(name: string, assign: (image: HTMLImageElement) => void) {
    decoding++;
    const img = new Image();
    img.src = "/art/pavilion/" + name + ".webp";
    void img
      .decode()
      .then(() => {
        if (!iterator && !done) assign(img);
      })
      .catch(() => {})
      .finally(() => {
        decoding--;
      });
  }
  if (imageName) load(imageName, image => { plate = image; });
  if (scene.realm === "festival" && scene.air !== "rain" && scene.air !== "snow")
    load("lantern", image => { paper = image; });
  let frame = 0,
    done = false;
  let finish!: (attach: Attach | undefined) => void;
  const ready = new Promise<Attach | undefined>((resolve) => {
    finish = resolve;
  });
  function slice() {
    frame = 0;
    // A slow or missing asset can never keep the answer waiting.
    if (decoding && performance.now() < deadline) {
      resume();
      return;
    }
    iterator ??= prepare(scene, width, height, plate, paper);
    const end = performance.now() + 3.5;
    do {
      const next = iterator.next();
      if (next.done) {
        finish(next.value);
        done = true;
        return;
      }
    } while (performance.now() < end);
    resume();
  }
  function resume() {
    if (!frame && !done && !document.hidden) frame = requestAnimationFrame(slice);
  }
  function pause() {
    cancelAnimationFrame(frame);
    frame = 0;
  }
  function cancel() {
    pause();
    done = true;
    plate = undefined;
    paper = undefined;
    iterator = undefined;
    finish(undefined);
  }
  const matches = (s: Scene, w: number, h: number) =>
    s.id === scene.id && s.realm === scene.realm && w === width && h === height;
  return { matches, ready, resume, pause, cancel };
}
type Job = ReturnType<typeof prepareJob>;
let warm: Job | undefined;
let expiry = 0;
function discard() {
  warm?.cancel();
  warm = undefined;
  window.clearTimeout(expiry);
}

function reserve(outcome: Outcome) {
  if (typeof window === "undefined" || document.hidden) return;
  const scene = sceneFor(outcome);
  const w = window.innerWidth,
    h = window.innerHeight;
  if (!warm?.matches(scene, w, h)) {
    discard();
    warm = prepareJob(scene, w, h);
  }
  window.clearTimeout(expiry);
  warm.resume();
  return warm;
}

/** Nonblocking. Never await this before revealing an answer. */
export function warmSky(outcome: Outcome): Promise<void> {
  const job = reserve(outcome);
  if (!job) return Promise.resolve();
  expiry = window.setTimeout(discard, 5000);
  return job.ready.then(() => {});
}

// Keep one procedural sky for as long as this card is in hand. A flip can
// hand it directly to Sky, even after a long pause. Returning the card or
// exiting the table must also cancel work that is already in progress.
export function warmCardSky(card: Extract<Outcome, { method: "tarot" }>) {
  const job = reserve(card);
  if (!job) return;
  return (revealed: boolean) => {
    if (warm !== job) return; // Already taken by Sky, or superseded.
    if (revealed) expiry = window.setTimeout(discard, 5000);
    else discard();
  };
}

function takeJob(scene: Scene, width: number, height: number) {
  if (warm?.matches(scene, width, height)) {
    const job = warm;
    warm = undefined;
    window.clearTimeout(expiry);
    return job;
  }
  discard();
  return prepareJob(scene, width, height);
}

export function Sky({ outcome, paused = false }: { outcome: Outcome; paused?: boolean }) {
  const ref = useRef<HTMLCanvasElement>(null);
  // Preserve the animation clock and the cached landscape across modal opens.
  const hold = useRef(paused);
  const resumeDrawing = useRef<(() => void) | null>(null);
  useEffect(() => {
    hold.current = paused;
    resumeDrawing.current?.();
  }, [paused]);
  useLayoutEffect(() => {
    const canvas = ref.current;
    if (!canvas) return;
    const context = canvas.getContext("2d");
    if (!context) return;
    const motion = window.matchMedia("(prefers-reduced-motion: reduce)");
    const scene = sceneFor(outcome);
    let job: Job | undefined;
    let painter: ((seconds: number) => void) | undefined;
    let frame = 0,
      prev = 0,
      time = 0,
      dirty = true;
    const asleep = () => document.hidden || hold.current;
    function suspend() {
      cancelAnimationFrame(frame);
      job?.pause();
    }
    // The star field runs continuously. The lake and lanterns still settle
    // after their 20-second passage, without stepping down to a choppy cadence.
    function schedule() {
      if (asleep() || motion.matches || !painter) return;
      if (scene.realm === "tarot" || time < 20) frame = requestAnimationFrame(loop);
    }
    function loop(now: number) {
      if (asleep()) return;
      const dt = now - prev;
      // Skip redundant ticks on fast displays. A stalled frame must not
      // send a meteor jumping across the screen when the thread recovers.
      if (dt >= 1000 / 60 - 1) {
        prev = now;
        time += Math.min(50, dt) / 1000;
        painter?.(time);
      }
      schedule();
    }
    const resume = () => {
      suspend();
      if (asleep()) return;
      if (dirty) {
        const width = canvas.clientWidth,
          height = canvas.clientHeight;
        if (!width || !height) return;
        job?.cancel();
        const current = takeJob(scene, width, height);
        job = current;
        painter = undefined;
        dirty = false;
        current.ready.then((attach) => {
          if (!attach || job !== current) return;
          painter = attach(canvas, context);
          job = undefined;
          resume();
        });
      }
      job?.resume();
      if (!painter) return;
      if (motion.matches) time = Math.max(1.9, time);
      painter(time);
      prev = performance.now();
      schedule();
    };
    // Attach a prewarmed landscape before the first draw of the reading.
    let currentWidth = canvas.clientWidth,
      currentHeight = canvas.clientHeight;
    const observer = new ResizeObserver(() => {
      if (currentWidth === canvas.clientWidth && currentHeight === canvas.clientHeight) return;
      currentWidth = canvas.clientWidth;
      currentHeight = canvas.clientHeight;
      dirty = true;
      resume();
    });
    resumeDrawing.current = resume;
    resume();
    observer.observe(canvas);
    motion.addEventListener("change", resume);
    document.addEventListener("visibilitychange", resume);
    return () => {
      suspend();
      job?.cancel();
      job = undefined;
      resumeDrawing.current = null;
      observer.disconnect();
      document.removeEventListener("visibilitychange", resume);
      motion.removeEventListener("change", resume);
    };
  }, [outcome]);
  return (
    <>
      <canvas ref={ref} aria-hidden="true" />
      <div aria-hidden="true" className={styles.starShade}
        data-reversed={outcome.method === "tarot" && outcome.reversed} />
    </>
  );
}
