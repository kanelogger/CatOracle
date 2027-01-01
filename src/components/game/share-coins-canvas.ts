import {
  buildCoinsShareData,
  type CoinsShareData,
  type CoinsShareStyle,
} from "../../lib/game/share-coins";
import type { Visit } from "../../lib/game/visit";

const DESIGN_W = 720;
const DESIGN_H = 960;
const EXPORT_SCALE = 1.5; // 1080 x 1440 PNG

const SERIF_FONT = '"LXGW WenKai", "Noto Serif SC Poem", "Songti SC", "STSong", "Noto Serif CJK SC", serif';
const SANS_FONT = '"PingFang SC", "Hiragino Sans GB", "Microsoft YaHei", "Noto Sans SC", sans-serif';

const NO_LINE_START = /^[，。！？；：、）】》」』”’.,!?;:)\]]/u;
const LINE_LABELS = ["初爻", "二爻", "三爻", "四爻", "五爻", "上爻"];

function clamp(value: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, value));
}

function hexToRgba(hex: string, alpha: number): string {
  const clean = hex.replace("#", "");
  if (clean.length !== 6) return `rgba(223, 186, 116, ${alpha})`;
  const n = parseInt(clean, 16);
  const r = (n >> 16) & 255;
  const g = (n >> 8) & 255;
  const b = n & 255;
  return `rgba(${r}, ${g}, ${b}, ${alpha})`;
}

export interface CoinsElaborateLayout {
  tabletW: number;
  tabletH: number;
  tabletX: number;
  tabletY: number;
  bezelPad: number;
  bridgeY: number;
  bridgeGap: number;
  boxY: number;
  bottomMargin: number;
}

/**
 * Pure, DOM-free vertical rhythm solver for the elaborate (Han inlaid-gold lacquer) coins card.
 * Keeps the entire foreground strictly inside the octagon (x: 102..618, y: 86..812) so the
 * bottom trigram metalwork relief stays 100% uncovered and legible.
 */
export function computeCoinsElaborateLayout(params: {
  hasQuestion: boolean;
  boxH: number;
}): CoinsElaborateLayout {
  const { hasQuestion, boxH } = params;
  const bezelPad = 7;
  const tabletW = 300;
  const tabletH = 400; // exact 3:4
  const tabletX = Math.round((DESIGN_W - tabletW) / 2); // 210
  const outerH = tabletH + bezelPad * 2; // 414

  const topFloor = hasQuestion ? 112 : 90;
  const preferredBottom = 796;
  const maxSafeBottom = 812; // preserves bottomMargin >= 148px for bottom relief

  const slackAtPreferred = preferredBottom - topFloor - outerH - boxH;
  const safeBottom = slackAtPreferred >= 44 ? preferredBottom : maxSafeBottom;
  const avail = Math.max(0, safeBottom - topFloor - outerH - boxH);

  const bridgeGap = clamp(Math.round(avail * 0.42), 28, 46);
  const gapTop = clamp(Math.round((avail - bridgeGap) * 0.48), 8, 48);
  const outerTop = topFloor + gapTop;
  const tabletY = outerTop + bezelPad;
  const outerBottom = tabletY + tabletH + bezelPad;
  const boxY = outerBottom + bridgeGap;
  const bridgeY = outerBottom + bridgeGap / 2;
  const bottomMargin = DESIGN_H - (boxY + boxH);

  return {
    tabletW,
    tabletH,
    tabletX,
    tabletY,
    bezelPad,
    bridgeY,
    bridgeGap,
    boxY,
    bottomMargin,
  };
}

export interface CoinsSimpleLayout {
  topEnd: number;
  tabletW: number;
  tabletH: number;
  tabletX: number;
  tabletY: number;
  tabletCenterY: number;
  identityY: number;
  identityH: number;
  readingBoxY: number;
  readingBoxH: number;
  footerY: number;
  footerH: number;
  bottomMargin: number;
  gapTopTablet: number;
  gapTabletId: number;
  gapIdBox: number;
  gapBoxFooter: number;
}

/**
 * Pure, DOM-free vertical rhythm solver for the simple (obsidian jade altar) coins card.
 * Guarantees exact vertical fill to 960px with strictly positive gaps and zero overlap.
 */
export function computeCoinsSimpleLayout(params: {
  hasQuestion: boolean;
  readingBoxH: number;
}): CoinsSimpleLayout {
  const { hasQuestion, readingBoxH } = params;
  const topEnd = hasQuestion ? 78 : 56;
  const identityH = 66;
  const footerH = 38;
  const bottomMargin = 36;

  let tabletH = 408;
  let tabletW = 306;
  let free = DESIGN_H - topEnd - tabletH - identityH - readingBoxH - footerH - bottomMargin;
  if (free < 64) {
    tabletH = Math.max(368, tabletH - (64 - free));
    tabletW = Math.round(tabletH * 0.75);
    free = DESIGN_H - topEnd - tabletH - identityH - readingBoxH - footerH - bottomMargin;
  }

  const gapTopTablet = Math.round(free * 0.28);
  const gapTabletId = Math.round(free * 0.22);
  const gapIdBox = Math.round(free * 0.26);
  const gapBoxFooter = free - gapTopTablet - gapTabletId - gapIdBox;

  const tabletX = Math.round((DESIGN_W - tabletW) / 2);
  const tabletY = topEnd + gapTopTablet;
  const tabletCenterY = tabletY + tabletH / 2;
  const identityY = tabletY + tabletH + gapTabletId;
  const readingBoxY = identityY + identityH + gapIdBox;
  const footerY = readingBoxY + readingBoxH + gapBoxFooter;

  return {
    topEnd,
    tabletW,
    tabletH,
    tabletX,
    tabletY,
    tabletCenterY,
    identityY,
    identityH,
    readingBoxY,
    readingBoxH,
    footerY,
    footerH,
    bottomMargin,
    gapTopTablet,
    gapTabletId,
    gapIdBox,
    gapBoxFooter,
  };
}

function loadImage(src: string): Promise<HTMLImageElement | null> {
  return new Promise((resolve) => {
    const img = new Image();
    img.decoding = "async";
    img.crossOrigin = "anonymous";
    img.onload = () => resolve(img);
    img.onerror = () => resolve(null);
    img.src = src;
  });
}

async function ensureFonts(): Promise<void> {
  if (typeof document === "undefined" || !document.fonts) return;
  const timeout = new Promise<void>((resolve) => window.setTimeout(resolve, 2000));
  const loading = Promise.allSettled([
    document.fonts.load(`600 26px "LXGW WenKai"`),
    document.fonts.load(`400 20px "Noto Serif SC Poem"`),
    document.fonts.ready,
  ]).then(() => {});
  await Promise.race([loading, timeout]);
}

function roundRectPath(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number,
) {
  const radius = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.arcTo(x + w, y, x + w, y + h, radius);
  ctx.arcTo(x + w, y + h, x, y + h, radius);
  ctx.arcTo(x, y + h, x, y, radius);
  ctx.arcTo(x, y, x + w, y, radius);
  ctx.closePath();
}

function drawCoverImage(
  ctx: CanvasRenderingContext2D,
  img: HTMLImageElement,
  dx: number,
  dy: number,
  dw: number,
  dh: number,
) {
  const iw = img.naturalWidth || dw;
  const ih = img.naturalHeight || dh;
  const scale = Math.max(dw / iw, dh / ih);
  const sw = dw / scale;
  const sh = dh / scale;
  const sx = (iw - sw) / 2;
  const sy = (ih - sh) / 2;
  ctx.drawImage(img, sx, sy, sw, sh, dx, dy, dw, dh);
}

function drawTrackedText(
  ctx: CanvasRenderingContext2D,
  text: string,
  x: number,
  y: number,
  tracking: number,
  align: "left" | "center" = "left",
): number {
  const chars = Array.from(text);
  const totalWidth =
    chars.reduce((sum, ch) => sum + ctx.measureText(ch).width, 0) +
    Math.max(0, chars.length - 1) * tracking;
  let cursor = align === "center" ? x - totalWidth / 2 : x;
  const prevAlign = ctx.textAlign;
  ctx.textAlign = "left";
  for (let i = 0; i < chars.length; i++) {
    ctx.fillText(chars[i], cursor, y);
    cursor += ctx.measureText(chars[i]).width + (i < chars.length - 1 ? tracking : 0);
  }
  ctx.textAlign = prevAlign;
  return totalWidth;
}

function wrapText(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number,
  maxLines: number,
): string[] {
  const clean = text.trim();
  if (!clean) return [];
  const chars = Array.from(clean);
  const lines: string[] = [];
  let current = "";
  let i = 0;

  while (i < chars.length) {
    const ch = chars[i];
    const next = current + ch;
    if (current && ctx.measureText(next).width > maxWidth) {
      if (NO_LINE_START.test(ch) && current.length > 1) {
        lines.push(next);
        current = "";
        i++;
      } else {
        lines.push(current);
        current = ch;
        i++;
      }
      if (lines.length === maxLines) {
        const rest = chars.slice(i).join("");
        if (rest) {
          let last = lines[maxLines - 1];
          while (last.length > 1 && ctx.measureText(last + "…").width > maxWidth) {
            last = Array.from(last).slice(0, -1).join("");
          }
          lines[maxLines - 1] = last.replace(/[，,、；;：:\s]+$/u, "") + "…";
        }
        return lines;
      }
    } else {
      current = next;
      i++;
    }
  }
  if (current) lines.push(current);
  return lines.slice(0, maxLines);
}

function drawCircularAvatar(
  ctx: CanvasRenderingContext2D,
  avatarImg: HTMLImageElement | null,
  cx: number,
  cy: number,
  radius: number,
  ringColor: string,
  ringWidth = 1.5,
) {
  ctx.save();
  ctx.beginPath();
  ctx.arc(cx, cy, radius, 0, Math.PI * 2);
  ctx.closePath();
  ctx.save();
  ctx.clip();
  if (avatarImg) {
    drawCoverImage(ctx, avatarImg, cx - radius, cy - radius, radius * 2, radius * 2);
  } else {
    ctx.fillStyle = "#182422";
    ctx.fillRect(cx - radius, cy - radius, radius * 2, radius * 2);
  }
  ctx.restore();
  ctx.beginPath();
  ctx.arc(cx, cy, radius, 0, Math.PI * 2);
  ctx.strokeStyle = ringColor;
  ctx.lineWidth = ringWidth;
  ctx.stroke();
  ctx.restore();
}

function drawMetallicBar(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  active: boolean,
) {
  ctx.save();
  if (active) {
    ctx.shadowColor = "rgba(255, 166, 72, 0.54)";
    ctx.shadowBlur = 11;
    const g = ctx.createLinearGradient(x, y, x + w, y + h);
    g.addColorStop(0, "#ffd48a");
    g.addColorStop(0.32, "#ffab53");
    g.addColorStop(0.75, "#f3923c");
    g.addColorStop(1, "#ffcb7c");
    ctx.fillStyle = g;
    roundRectPath(ctx, x, y, w, h, 1.5);
    ctx.fill();
  } else {
    const g = ctx.createLinearGradient(x, y, x + w, y + h);
    g.addColorStop(0, "#f2dfb0");
    g.addColorStop(0.32, "#e0be82");
    g.addColorStop(0.75, "#cfa86c");
    g.addColorStop(1, "#ecd39c");
    ctx.fillStyle = g;
    roundRectPath(ctx, x, y, w, h, 1.5);
    ctx.fill();
  }
  // Crisp upper sheen highlight
  ctx.shadowBlur = 0;
  ctx.fillStyle = active ? "rgba(255, 250, 224, 0.56)" : "rgba(255, 252, 234, 0.44)";
  ctx.fillRect(x + 1, y, Math.max(0, w - 2), 1.3);
  ctx.restore();
}

function drawJadeTablet(
  ctx: CanvasRenderingContext2D,
  data: CoinsShareData,
  jadeImg: HTMLImageElement | null,
  x: number,
  y: number,
  w: number,
  h: number,
  mode: "elaborate" | "simple",
) {
  const { theme } = data;
  ctx.save();

  if (mode === "elaborate") {
    const pad = 7;
    const bx = x - pad;
    const by = y - pad;
    const bw = w + pad * 2;
    const bh = h + pad * 2;

    // Deep lacquer bezel elevation shadow
    ctx.save();
    ctx.shadowColor = "rgba(0, 0, 0, 0.72)";
    ctx.shadowBlur = 40;
    ctx.shadowOffsetY = 18;
    ctx.fillStyle = "#181612";
    roundRectPath(ctx, bx, by, bw, bh, 13);
    ctx.fill();
    ctx.restore();

    const bezelGrad = ctx.createLinearGradient(bx, by, bx + bw, by + bh);
    bezelGrad.addColorStop(0, "#24211b");
    bezelGrad.addColorStop(1, "#12110e");
    roundRectPath(ctx, bx, by, bw, bh, 13);
    ctx.fillStyle = bezelGrad;
    ctx.fill();
    ctx.strokeStyle = hexToRgba(theme.accent, 0.62);
    ctx.lineWidth = 1.5;
    ctx.stroke();

    roundRectPath(ctx, bx + 3.5, by + 3.5, bw - 7, bh - 7, 11);
    ctx.strokeStyle = hexToRgba(theme.silverAccent, 0.32);
    ctx.lineWidth = 0.9;
    ctx.stroke();
  } else {
    ctx.save();
    ctx.shadowColor = theme.simpleGlow;
    ctx.shadowBlur = 48;
    ctx.fillStyle = "#0d221e";
    roundRectPath(ctx, x, y, w, h, 10);
    ctx.fill();
    ctx.restore();

    ctx.save();
    ctx.shadowColor = "rgba(2, 8, 10, 0.68)";
    ctx.shadowBlur = 32;
    ctx.shadowOffsetY = 14;
    ctx.fillStyle = "#0d221e";
    roundRectPath(ctx, x, y, w, h, 10);
    ctx.fill();
    ctx.restore();
  }

  // Jade surface
  ctx.save();
  roundRectPath(ctx, x, y, w, h, 9);
  ctx.clip();
  ctx.fillStyle = "#0d221e";
  ctx.fillRect(x, y, w, h);
  if (jadeImg) {
    drawCoverImage(ctx, jadeImg, x, y, w, h);
  }
  ctx.restore();

  roundRectPath(ctx, x, y, w, h, 9);
  ctx.strokeStyle = mode === "elaborate" ? "rgba(218, 192, 132, 0.28)" : "rgba(214, 188, 134, 0.24)";
  ctx.lineWidth = 1;
  ctx.stroke();

  // Primary hexagram title
  const titleFontSize = Math.round(h * 0.075);
  ctx.save();
  ctx.font = `600 ${titleFontSize}px ${SERIF_FONT}`;
  ctx.fillStyle = "#ffdfa3";
  ctx.textBaseline = "middle";
  ctx.shadowColor = "rgba(0, 0, 0, 0.85)";
  ctx.shadowBlur = 8;
  ctx.shadowOffsetY = 2;
  drawTrackedText(ctx, data.primaryName, x + w / 2, y + h * 0.165, titleFontSize * 0.15, "center");
  ctx.restore();

  // 6 lines top-to-bottom (上爻 down to 初爻)
  const labelW = w * 0.14;
  const markW = w * 0.10;
  const gap = w * 0.04;
  const rowW = w * 0.78;
  const rowStartX = x + (w - rowW) / 2;
  const barX = rowStartX + labelW + gap;
  const barW = rowW - labelW - markW - gap * 2;
  const barH = Math.max(9, Math.round(h * 0.028));
  const rowPitch = h * 0.088;
  const firstRowY = y + h * 0.285;
  const labelFontSize = Math.round(h * 0.036);

  ctx.save();
  ctx.font = `500 ${labelFontSize}px ${SERIF_FONT}`;
  ctx.textBaseline = "middle";

  for (let displayIdx = 0; displayIdx < 6; displayIdx++) {
    const lineIdx = 5 - displayIdx; // 5 (上爻) down to 0 (初爻)
    const val = data.lines[lineIdx];
    const isYang = val % 2 === 1;
    const isActive = val === 6 || val === 9;
    const ry = firstRowY + displayIdx * rowPitch;

    ctx.fillStyle = isActive ? "#ffab53" : "#e4d3b0";
    ctx.textAlign = "left";
    ctx.shadowColor = isActive ? "rgba(243, 137, 56, 0.65)" : "rgba(0, 0, 0, 0.75)";
    ctx.shadowBlur = isActive ? 8 : 4;
    ctx.fillText(LINE_LABELS[lineIdx], rowStartX, ry);

    ctx.shadowBlur = 0;
    if (isYang) {
      drawMetallicBar(ctx, barX, ry - barH / 2, barW, barH, isActive);
    } else {
      const segW = barW * 0.44;
      drawMetallicBar(ctx, barX, ry - barH / 2, segW, barH, isActive);
      drawMetallicBar(ctx, barX + barW - segW, ry - barH / 2, segW, barH, isActive);
    }

    if (isActive) {
      ctx.fillStyle = "#ffab53";
      ctx.textAlign = "center";
      ctx.shadowColor = "rgba(243, 137, 56, 0.65)";
      ctx.shadowBlur = 8;
      ctx.fillText(val === 6 ? "×" : "○", rowStartX + rowW - markW / 2, ry);
    }
  }
  ctx.restore();

  // Bottom caption inside tablet
  const caption = data.resultingName ? `变卦 · ${data.resultingName}` : "六爻皆静";
  ctx.save();
  ctx.font = `400 ${Math.round(h * 0.036)}px ${SERIF_FONT}`;
  ctx.fillStyle = "#d6e3da";
  ctx.textBaseline = "middle";
  ctx.shadowColor = "rgba(0, 0, 0, 0.85)";
  ctx.shadowBlur = 6;
  drawTrackedText(ctx, caption, x + w / 2, y + h * 0.865, 2, "center");
  ctx.restore();

  ctx.restore();
}

function drawMiniHexagram(
  ctx: CanvasRenderingContext2D,
  hexBits: number[],
  cx: number,
  cy: number,
  changing: number[],
  baseColor: string,
  highlightColor: string,
) {
  const w = 15;
  const h = 19;
  const barH = 1.9;
  const step = (h - barH) / 5;
  const topY = cy - h / 2;

  ctx.save();
  for (let displayIdx = 0; displayIdx < 6; displayIdx++) {
    const lineIdx = 5 - displayIdx;
    const isYang = hexBits[lineIdx] === 1;
    const isChanged = changing.includes(lineIdx + 1);
    const y = topY + displayIdx * step;
    ctx.fillStyle = isChanged ? highlightColor : baseColor;
    if (isYang) {
      ctx.fillRect(cx - w / 2, y, w, barH);
    } else {
      const segW = 6.2;
      ctx.fillRect(cx - w / 2, y, segW, barH);
      ctx.fillRect(cx + w / 2 - segW, y, segW, barH);
    }
  }
  ctx.restore();
}

function drawElaborateBridge(
  ctx: CanvasRenderingContext2D,
  data: CoinsShareData,
  y: number,
) {
  const { theme } = data;
  const cx = DESIGN_W / 2;
  ctx.save();
  ctx.font = `600 13.5px ${SERIF_FONT}`;
  ctx.textBaseline = "middle";
  ctx.textAlign = "center";

  const tracking = 1.8;
  const textW =
    Array.from(data.metaLine).reduce((sum, ch) => sum + ctx.measureText(ch).width, 0) +
    Math.max(0, Array.from(data.metaLine).length - 1) * tracking;
  const iconOffset = textW / 2 + 18;
  const lineStart = iconOffset + 16;
  const lineEnd = 248;

  const leftGrad = ctx.createLinearGradient(cx - lineEnd, y, cx - lineStart, y);
  leftGrad.addColorStop(0, hexToRgba(theme.accent, 0));
  leftGrad.addColorStop(1, hexToRgba(theme.accent, 0.56));
  ctx.strokeStyle = leftGrad;
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(cx - lineEnd, y);
  ctx.lineTo(cx - lineStart, y);
  ctx.stroke();

  const rightGrad = ctx.createLinearGradient(cx + lineStart, y, cx + lineEnd, y);
  rightGrad.addColorStop(0, hexToRgba(theme.accent, 0.56));
  rightGrad.addColorStop(1, hexToRgba(theme.accent, 0));
  ctx.strokeStyle = rightGrad;
  ctx.beginPath();
  ctx.moveTo(cx + lineStart, y);
  ctx.lineTo(cx + lineEnd, y);
  ctx.stroke();

  drawMiniHexagram(
    ctx,
    data.primaryBits,
    cx - iconOffset,
    y,
    data.changing,
    hexToRgba(theme.silverAccent, 0.85),
    "#ffab53",
  );

  if (data.resultingBits) {
    drawMiniHexagram(
      ctx,
      data.resultingBits,
      cx + iconOffset,
      y,
      data.changing,
      hexToRgba(theme.silverAccent, 0.85),
      theme.accent,
    );
  } else {
    ctx.save();
    ctx.translate(cx + iconOffset, y);
    ctx.rotate(Math.PI / 4);
    ctx.strokeStyle = hexToRgba(theme.accent, 0.72);
    ctx.lineWidth = 1;
    ctx.strokeRect(-3.5, -3.5, 7, 7);
    ctx.restore();
  }

  ctx.fillStyle = theme.accent;
  drawTrackedText(ctx, data.metaLine, cx, y, tracking, "center");
  ctx.restore();
}

function drawElaboratePlaque(
  ctx: CanvasRenderingContext2D,
  data: CoinsShareData,
  avatarImg: HTMLImageElement | null,
  x: number,
  y: number,
  w: number,
  h: number,
  quoteLines: string[],
  whisperLines: string[],
) {
  const { theme } = data;
  ctx.save();

  ctx.save();
  ctx.shadowColor = "rgba(0, 0, 0, 0.72)";
  ctx.shadowBlur = 32;
  ctx.shadowOffsetY = 14;
  ctx.fillStyle = theme.plaqueBg;
  roundRectPath(ctx, x, y, w, h, 3);
  ctx.fill();
  ctx.restore();

  roundRectPath(ctx, x, y, w, h, 3);
  ctx.fillStyle = theme.plaqueBg;
  ctx.fill();
  ctx.strokeStyle = theme.plaqueBorder;
  ctx.lineWidth = 1.25;
  ctx.stroke();

  // Inset silver hairline
  roundRectPath(ctx, x + 4.5, y + 4.5, w - 9, h - 9, 2);
  ctx.strokeStyle = hexToRgba(theme.silverAccent, 0.28);
  ctx.lineWidth = 0.85;
  ctx.stroke();

  // Fine gold corner L-ticks
  const tick = 9;
  ctx.strokeStyle = hexToRgba(theme.accent, 0.78);
  ctx.lineWidth = 1.3;
  ctx.beginPath();
  ctx.moveTo(x, y + tick);
  ctx.lineTo(x, y);
  ctx.lineTo(x + tick, y);
  ctx.moveTo(x + w - tick, y);
  ctx.lineTo(x + w, y);
  ctx.lineTo(x + w, y + tick);
  ctx.moveTo(x, y + h - tick);
  ctx.lineTo(x, y + h);
  ctx.lineTo(x + tick, y + h);
  ctx.moveTo(x + w - tick, y + h);
  ctx.lineTo(x + w, y + h);
  ctx.lineTo(x + w, y + h - tick);
  ctx.stroke();

  // Header: circular avatar + 上玄月 · 玄机 + 解卦
  const padX = 24;
  const headerY = y + 36;
  drawCircularAvatar(ctx, avatarImg, x + padX + 20, headerY, 20, theme.accent, 1.5);

  ctx.font = `600 14px ${SERIF_FONT}`;
  ctx.fillStyle = theme.accent;
  ctx.textBaseline = "middle";
  ctx.textAlign = "left";
  drawTrackedText(ctx, "上玄月 · 玄机", x + padX + 52, headerY, 2.5, "left");

  ctx.font = `400 12px ${SANS_FONT}`;
  ctx.fillStyle = theme.silverAccent;
  ctx.textAlign = "right";
  ctx.fillText("解卦", x + w - padX, headerY);

  // Quote
  let textY = y + 70;
  ctx.font = `600 20.5px ${SERIF_FONT}`;
  ctx.fillStyle = theme.ink;
  ctx.textAlign = "left";
  ctx.textBaseline = "top";
  const quoteLineH = 29;
  for (const line of quoteLines) {
    ctx.fillText(line, x + padX, textY);
    textY += quoteLineH;
  }

  // Whisper
  if (whisperLines.length > 0) {
    textY += 5;
    ctx.font = `400 14.5px ${SERIF_FONT}`;
    ctx.fillStyle = theme.subtext;
    const whisperLineH = 23;
    for (const line of whisperLines) {
      ctx.fillText(line, x + padX, textY);
      textY += whisperLineH;
    }
  }

  ctx.restore();
}

function renderElaborateCoins(
  ctx: CanvasRenderingContext2D,
  data: CoinsShareData,
  assets: {
    bgImg: HTMLImageElement | null;
    jadeImg: HTMLImageElement | null;
    avatarImg: HTMLImageElement | null;
  },
) {
  const { theme } = data;
  ctx.fillStyle = theme.baseBg;
  ctx.fillRect(0, 0, DESIGN_W, DESIGN_H);

  if (assets.bgImg) {
    drawCoverImage(ctx, assets.bgImg, 0, 0, DESIGN_W, DESIGN_H);
  }

  // Plaque sized to stay strictly inside the Han octagon rails (x: 102..618).
  const boxX = 102;
  const boxW = 516;
  const innerW = boxW - 48;

  ctx.font = `600 20.5px ${SERIF_FONT}`;
  const quoteText = data.quote ? `「${data.quote.replace(/^「|」$/gu, "")}」` : "";
  const quoteLines = wrapText(ctx, quoteText, innerW, 2);

  ctx.font = `400 14.5px ${SERIF_FONT}`;
  const whisperLines = data.whisper ? wrapText(ctx, data.whisper, innerW, 2) : [];

  const quoteBlockH = quoteLines.length * 29;
  const whisperBlockH = whisperLines.length > 0 ? 5 + whisperLines.length * 23 : 0;
  const boxH = 70 + quoteBlockH + whisperBlockH + 20;

  const layout = computeCoinsElaborateLayout({
    hasQuestion: data.showQuestion && !!data.questionLine,
    boxH,
  });

  // Optional top question line seated calmly inside top of octagon
  if (data.showQuestion && data.questionLine) {
    ctx.save();
    ctx.font = `400 14px ${SANS_FONT}`;
    ctx.fillStyle = theme.questionColor;
    ctx.textBaseline = "middle";
    drawTrackedText(ctx, data.questionLine, DESIGN_W / 2, 92, 1.2, "center");
    ctx.restore();
  }

  // Dark jade tablet framed by inlaid-gold & silver bezel
  drawJadeTablet(
    ctx,
    data,
    assets.jadeImg,
    layout.tabletX,
    layout.tabletY,
    layout.tabletW,
    layout.tabletH,
    "elaborate",
  );

  // Mini hexagram transition bridge
  drawElaborateBridge(ctx, data, layout.bridgeY);

  // Obsidian-lacquer dialogue plaque
  drawElaboratePlaque(
    ctx,
    data,
    assets.avatarImg,
    boxX,
    layout.boxY,
    boxW,
    boxH,
    quoteLines,
    whisperLines,
  );
}

function seededRandom(seed: number): () => number {
  let s = seed >>> 0;
  return () => {
    s = (Math.imul(s, 1664525) + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

function renderSimpleCoins(
  ctx: CanvasRenderingContext2D,
  data: CoinsShareData,
  assets: {
    jadeImg: HTMLImageElement | null;
    avatarImg: HTMLImageElement | null;
  },
) {
  const { theme } = data;

  const boxX = 68;
  const boxW = 584;
  const labelW = 48;
  const textMaxW = boxW - 52 - labelW;

  ctx.font = `400 14.5px ${SERIF_FONT}`;
  const judgmentLines = wrapText(ctx, data.judgmentSummary, textMaxW, 2);
  ctx.font = `400 15px ${SERIF_FONT}`;
  const readingLines = wrapText(ctx, data.simpleReading, textMaxW, 3);

  const judgmentH = judgmentLines.length * 24;
  const readingH = readingLines.length * 25;
  const readingBoxH = 20 + judgmentH + 22 + readingH + 20;

  const layout = computeCoinsSimpleLayout({
    hasQuestion: data.showQuestion && !!data.questionLine,
    readingBoxH,
  });

  // 1. Deep nocturnal teal-slate gradient + radial bloom
  const bgGrad = ctx.createLinearGradient(0, 0, 0, DESIGN_H);
  bgGrad.addColorStop(0, "#071419");
  bgGrad.addColorStop(0.52, "#0a1d24");
  bgGrad.addColorStop(1, "#07151b");
  ctx.fillStyle = bgGrad;
  ctx.fillRect(0, 0, DESIGN_W, DESIGN_H);

  const bloom = ctx.createRadialGradient(
    DESIGN_W / 2,
    layout.tabletCenterY,
    24,
    DESIGN_W / 2,
    layout.tabletCenterY,
    380,
  );
  bloom.addColorStop(0, theme.simpleGlow);
  bloom.addColorStop(0.55, "rgba(255, 186, 108, 0.04)");
  bloom.addColorStop(1, "rgba(7, 20, 25, 0)");
  ctx.fillStyle = bloom;
  ctx.fillRect(0, 0, DESIGN_W, DESIGN_H);

  // 2. Deterministic quiet glints
  const rand = seededRandom(data.primary.number * 113 + 73);
  for (let i = 0; i < 38; i++) {
    const sx = 42 + rand() * (DESIGN_W - 84);
    const sy = 42 + rand() * (DESIGN_H - 84);
    const dist = Math.hypot(sx - DESIGN_W / 2, sy - layout.tabletCenterY);
    if (dist < 190) continue;
    const r = 0.8 + rand() * 1.3;
    const alpha = 0.14 + rand() * 0.30;
    ctx.fillStyle = `rgba(240, 212, 154, ${alpha.toFixed(3)})`;
    ctx.beginPath();
    ctx.arc(sx, sy, r, 0, Math.PI * 2);
    ctx.fill();
  }

  // 3. Octagonal Bagua frame & 2 concentric water-ripple rings
  const cx = DESIGN_W / 2;
  const cy = layout.tabletCenterY;
  ctx.save();
  ctx.strokeStyle = "rgba(161, 215, 196, 0.12)";
  ctx.lineWidth = 0.9;
  ctx.beginPath();
  ctx.arc(cx, cy, 210, 0, Math.PI * 2);
  ctx.stroke();

  ctx.strokeStyle = "rgba(228, 198, 142, 0.10)";
  ctx.setLineDash([4, 6]);
  ctx.beginPath();
  ctx.arc(cx, cy, 256, 0, Math.PI * 2);
  ctx.stroke();
  ctx.setLineDash([]);

  ctx.strokeStyle = "rgba(161, 215, 196, 0.11)";
  const octR = 240;
  ctx.beginPath();
  for (let i = 0; i < 8; i++) {
    const ang = (Math.PI / 4) * i - Math.PI / 2;
    const ox = cx + Math.cos(ang) * octR;
    const oy = cy + Math.sin(ang) * octR;
    if (i === 0) ctx.moveTo(ox, oy);
    else ctx.lineTo(ox, oy);
  }
  ctx.closePath();
  ctx.stroke();

  // 4 cardinal ticks
  ctx.strokeStyle = "rgba(228, 198, 142, 0.28)";
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(cx, cy - 266);
  ctx.lineTo(cx, cy - 246);
  ctx.moveTo(cx, cy + 246);
  ctx.lineTo(cx, cy + 266);
  ctx.moveTo(cx - 266, cy);
  ctx.lineTo(cx - 246, cy);
  ctx.moveTo(cx + 246, cy);
  ctx.lineTo(cx + 266, cy);
  ctx.stroke();
  ctx.restore();

  // 4. Double hairline outer frame
  ctx.save();
  ctx.strokeStyle = "rgba(161, 215, 196, 0.26)";
  ctx.lineWidth = 1;
  ctx.strokeRect(24, 24, DESIGN_W - 48, DESIGN_H - 48);
  ctx.strokeStyle = "rgba(228, 198, 142, 0.14)";
  ctx.lineWidth = 0.9;
  ctx.strokeRect(32, 32, DESIGN_W - 64, DESIGN_H - 64);
  ctx.restore();

  // 5. Optional top question line
  if (data.showQuestion && data.questionLine) {
    ctx.save();
    ctx.font = `400 14.5px ${SANS_FONT}`;
    ctx.fillStyle = "#c7d8d2";
    ctx.textBaseline = "middle";
    drawTrackedText(ctx, data.questionLine, DESIGN_W / 2, 54, 1.2, "center");
    ctx.restore();
  }

  // 6. Hero jade tablet
  drawJadeTablet(
    ctx,
    data,
    assets.jadeImg,
    layout.tabletX,
    layout.tabletY,
    layout.tabletW,
    layout.tabletH,
    "simple",
  );

  // 7. Centered identity block
  ctx.save();
  ctx.font = `600 24px ${SERIF_FONT}`;
  ctx.fillStyle = "#f5deb3";
  ctx.textBaseline = "top";
  drawTrackedText(ctx, data.hexPairTitle, DESIGN_W / 2, layout.identityY + 4, 2.8, "center");

  ctx.font = `400 13.5px ${SERIF_FONT}`;
  ctx.fillStyle = "#bfcfc9";
  drawTrackedText(ctx, data.subCaption, DESIGN_W / 2, layout.identityY + 40, 1.5, "center");
  ctx.restore();

  // 8. Calm reading box
  const boxY = layout.readingBoxY;
  ctx.save();
  roundRectPath(ctx, boxX, boxY, boxW, readingBoxH, 3);
  ctx.fillStyle = "rgba(8, 22, 27, 0.74)";
  ctx.fill();
  ctx.strokeStyle = "rgba(161, 215, 196, 0.24)";
  ctx.lineWidth = 1;
  ctx.stroke();

  const textX = boxX + 26 + labelW;
  let cursorY = boxY + 20;

  ctx.font = `600 13px ${SERIF_FONT}`;
  ctx.fillStyle = "#a1d7c4";
  ctx.textAlign = "left";
  ctx.textBaseline = "top";
  ctx.fillText("卦辞", boxX + 26, cursorY + 3);

  ctx.font = `400 14.5px ${SERIF_FONT}`;
  ctx.fillStyle = "#dce8e4";
  for (const line of judgmentLines) {
    ctx.fillText(line, textX, cursorY);
    cursorY += 24;
  }

  const divY = cursorY + 11;
  ctx.strokeStyle = "rgba(161, 215, 196, 0.16)";
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(boxX + 26, divY);
  ctx.lineTo(boxX + boxW - 26, divY);
  ctx.stroke();

  cursorY = divY + 11;
  ctx.font = `600 13px ${SERIF_FONT}`;
  ctx.fillStyle = "#a1d7c4";
  ctx.fillText("玄机", boxX + 26, cursorY + 3);

  ctx.font = `400 15px ${SERIF_FONT}`;
  ctx.fillStyle = "#f8ecd4";
  for (const line of readingLines) {
    ctx.fillText(line, textX, cursorY);
    cursorY += 25;
  }
  ctx.restore();

  // 9. Bottom centered signature (ONLY avatar + 上玄月 · 玄机)
  const footerCy = layout.footerY + layout.footerH / 2;
  ctx.save();
  ctx.font = `400 14.5px ${SERIF_FONT}`;
  const sigText = "上玄月 · 玄机";
  const sigTracking = 2.6;
  const sigW =
    Array.from(sigText).reduce((sum, ch) => sum + ctx.measureText(ch).width, 0) +
    Math.max(0, Array.from(sigText).length - 1) * sigTracking;
  const avatarR = 17;
  const gap = 10;
  const totalW = avatarR * 2 + gap + sigW;
  const startX = (DESIGN_W - totalW) / 2;

  drawCircularAvatar(
    ctx,
    assets.avatarImg,
    startX + avatarR,
    footerCy,
    avatarR,
    "rgba(161, 215, 196, 0.58)",
    1.1,
  );
  ctx.fillStyle = "#a9dcc9";
  ctx.textBaseline = "middle";
  drawTrackedText(ctx, sigText, startX + avatarR * 2 + gap, footerCy, sigTracking, "left");
  ctx.restore();
}

export async function renderCoinsShareBlob(
  visit: Visit,
  options: { showQuestion: boolean; style?: CoinsShareStyle },
): Promise<Blob> {
  const style: CoinsShareStyle = options.style ?? "elaborate";
  const data = buildCoinsShareData(visit, options.showQuestion);
  if (!data) {
    throw new Error("当前记录不是六爻结果，暂不支持生成分享图。");
  }

  await ensureFonts();

  const canvas = document.createElement("canvas");
  canvas.width = Math.round(DESIGN_W * EXPORT_SCALE);
  canvas.height = Math.round(DESIGN_H * EXPORT_SCALE);
  const ctx = canvas.getContext("2d");
  if (!ctx) {
    throw new Error("浏览器未能初始化画布，请重试。");
  }
  ctx.scale(EXPORT_SCALE, EXPORT_SCALE);

  if (style === "simple") {
    const [jadeImg, avatarImg] = await Promise.all([
      loadImage(data.jadeSrc),
      loadImage(data.avatarSrc),
    ]);
    renderSimpleCoins(ctx, data, { jadeImg, avatarImg });
  } else {
    const [bgImg, jadeImg, avatarImg] = await Promise.all([
      loadImage(data.theme.bgSrc),
      loadImage(data.jadeSrc),
      loadImage(data.avatarSrc),
    ]);
    renderElaborateCoins(ctx, data, { bgImg, jadeImg, avatarImg });
  }

  return new Promise<Blob>((resolve, reject) => {
    canvas.toBlob(
      (blob) => {
        if (blob) resolve(blob);
        else reject(new Error("生成 PNG 图片失败，请重试。"));
      },
      "image/png",
      1,
    );
  });
}
