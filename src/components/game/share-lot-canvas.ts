import { buildLotShareData, type LotShareData, type LotShareStyle } from "../../lib/game/share-lot";
import type { LotLevel } from "../../lib/ritual/lots";
import type { Visit } from "../../lib/game/visit";
import { drawLotSeal } from "./seal-imprint.js";

const DESIGN_W = 720;
const DESIGN_H = 960;
const EXPORT_SCALE = 1.5; // 1080 x 1440 PNG

const SLIP_FONT = '"Slip Kai", "Kaiti SC", "STKaiti", "KaiTi", "LXGW WenKai", "Noto Serif SC Poem", "Songti SC", serif';
const SERIF_FONT = '"LXGW WenKai", "Noto Serif SC Poem", "Songti SC", "STSong", "Noto Serif CJK SC", serif';
const SANS_FONT = '"PingFang SC", "Hiragino Sans GB", "Microsoft YaHei", "Noto Sans SC", sans-serif';

const NO_LINE_START = /^[，。！？；：、）】》」』”’.,!?;:)\]]/u;

const sealCache = new Map<LotLevel, HTMLCanvasElement>();

function clamp(value: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, value));
}

function hexToRgba(hex: string, alpha: number): string {
  const clean = hex.replace("#", "");
  if (clean.length !== 6) return `rgba(158, 45, 29, ${alpha})`;
  const n = parseInt(clean, 16);
  const r = (n >> 16) & 255;
  const g = (n >> 8) & 255;
  const b = n & 255;
  return `rgba(${r}, ${g}, ${b}, ${alpha})`;
}

export interface LotElaborateLayout {
  slipW: number;
  slipH: number;
  slipX: number;
  slipY: number;
  bridgeY: number;
  bridgeGap: number;
  boxY: number;
  bottomMargin: number;
}

/**
 * Pure, DOM-free vertical rhythm solver for the elaborate (Song cold-gold xuan paper) lot card.
 * Guarantees boxY + boxH + bottomMargin === 960 with generous border breathing room.
 */
export function computeLotElaborateLayout(params: {
  hasQuestion: boolean;
  boxH: number;
}): LotElaborateLayout {
  const { hasQuestion, boxH } = params;
  const slipW = 328;
  const slipH = 492;
  const slipX = 196;

  const topFloor = hasQuestion ? 74 : 52;
  const knotClearance = 24;
  const avail = DESIGN_H - topFloor - knotClearance - slipH - boxH;
  const bridgeGap0 = clamp(Math.round(avail * 0.30), 34, 48);
  const bottomMargin0 = clamp(Math.round(avail * 0.28), 34, 48);
  const gapAbove0 = avail - bridgeGap0 - bottomMargin0;
  const slipY = clamp(
    topFloor + knotClearance + gapAbove0,
    hasQuestion ? 114 : 100,
    hasQuestion ? 148 : 138,
  );

  const rem = DESIGN_H - (slipY + slipH) - boxH;
  const bridgeGap = clamp(Math.round(rem * 0.50), 32, 52);
  const bottomMargin = rem - bridgeGap;
  const boxY = slipY + slipH + bridgeGap;
  const bridgeY = slipY + slipH + bridgeGap / 2;

  return {
    slipW,
    slipH,
    slipX,
    slipY,
    bridgeY,
    bridgeGap,
    boxY,
    bottomMargin,
  };
}

export interface LotSimpleLayout {
  topEnd: number;
  slipW: number;
  slipH: number;
  slipX: number;
  slipY: number;
  slipCenterY: number;
  identityY: number;
  identityH: number;
  readingBoxY: number;
  readingBoxH: number;
  footerY: number;
  footerH: number;
  bottomMargin: number;
  gapTopSlip: number;
  gapSlipId: number;
  gapIdBox: number;
  gapBoxFooter: number;
}

/**
 * Pure, DOM-free vertical rhythm solver for the simple (water-town lantern night) lot card.
 * Guarantees exact vertical fill to 960px with strictly positive gaps and zero overlap.
 */
export function computeLotSimpleLayout(params: {
  hasQuestion: boolean;
  readingBoxH: number;
}): LotSimpleLayout {
  const { hasQuestion, readingBoxH } = params;
  const topEnd = hasQuestion ? 78 : 56;
  const identityH = 66;
  const footerH = 38;
  const bottomMargin = 36;

  let slipH = 456;
  let slipW = 304;
  let free = DESIGN_H - topEnd - slipH - identityH - readingBoxH - footerH - bottomMargin;
  if (free < 64) {
    slipH = Math.max(416, slipH - (64 - free));
    slipW = Math.round((slipH * 2) / 3);
    free = DESIGN_H - topEnd - slipH - identityH - readingBoxH - footerH - bottomMargin;
  }

  const gapTopSlip = Math.round(free * 0.28);
  const gapSlipId = Math.round(free * 0.22);
  const gapIdBox = Math.round(free * 0.26);
  const gapBoxFooter = free - gapTopSlip - gapSlipId - gapIdBox;

  const slipX = Math.round((DESIGN_W - slipW) / 2);
  const slipY = topEnd + gapTopSlip;
  const slipCenterY = slipY + slipH / 2;
  const identityY = slipY + slipH + gapSlipId;
  const readingBoxY = identityY + identityH + gapIdBox;
  const footerY = readingBoxY + readingBoxH + gapBoxFooter;

  return {
    topEnd,
    slipW,
    slipH,
    slipX,
    slipY,
    slipCenterY,
    identityY,
    identityH,
    readingBoxY,
    readingBoxH,
    footerY,
    footerH,
    bottomMargin,
    gapTopSlip,
    gapSlipId,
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
    document.fonts.load(`600 26px "Slip Kai"`),
    document.fonts.load(`400 20px "LXGW WenKai"`),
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

function drawTaperedArrow(
  ctx: CanvasRenderingContext2D,
  x: number,
  cy: number,
  width: number,
  height: number,
  color: string,
  flip = false,
) {
  ctx.save();
  ctx.translate(x, cy);
  if (flip) ctx.scale(-1, 1);
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.moveTo(0, -height * 0.08);
  ctx.lineTo(width * 0.78, -height * 0.08);
  ctx.lineTo(width * 0.89, -height * 0.5);
  ctx.lineTo(width, 0);
  ctx.lineTo(width * 0.89, height * 0.5);
  ctx.lineTo(width * 0.78, height * 0.08);
  ctx.lineTo(0, height * 0.08);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

function getEngravedSeal(level: LotLevel): HTMLCanvasElement | null {
  const cached = sealCache.get(level);
  if (cached) return cached;
  if (typeof document === "undefined") return null;
  const c = document.createElement("canvas");
  if (!drawLotSeal(c, level, 2)) return null;
  sealCache.set(level, c);
  return c;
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
    ctx.fillStyle = "#5c3422";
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

function drawFortuneSlip(
  ctx: CanvasRenderingContext2D,
  data: LotShareData,
  slipImg: HTMLImageElement | null,
  x: number,
  y: number,
  w: number,
  h: number,
  mode: "light" | "dark",
) {
  ctx.save();
  // Soft layered paper elevation shadows
  if (mode === "light") {
    ctx.save();
    ctx.shadowColor = "rgba(68, 42, 18, 0.24)";
    ctx.shadowBlur = 34;
    ctx.shadowOffsetY = 18;
    ctx.fillStyle = "#f2e2c2";
    roundRectPath(ctx, x, y, w, h, 3);
    ctx.fill();
    ctx.restore();

    ctx.save();
    ctx.shadowColor = "rgba(74, 46, 20, 0.16)";
    ctx.shadowBlur = 10;
    ctx.shadowOffsetY = 4;
    ctx.fillStyle = "#f2e2c2";
    roundRectPath(ctx, x, y, w, h, 3);
    ctx.fill();
    ctx.restore();
  } else {
    ctx.save();
    ctx.shadowColor = "rgba(255, 166, 86, 0.16)";
    ctx.shadowBlur = 52;
    ctx.shadowOffsetY = 0;
    ctx.fillStyle = "#efdcb6";
    roundRectPath(ctx, x, y, w, h, 3);
    ctx.fill();
    ctx.restore();

    ctx.save();
    ctx.shadowColor = "rgba(2, 6, 14, 0.65)";
    ctx.shadowBlur = 34;
    ctx.shadowOffsetY = 18;
    ctx.fillStyle = "#efdcb6";
    roundRectPath(ctx, x, y, w, h, 3);
    ctx.fill();
    ctx.restore();
  }

  // Slip surface image + subtle paper sheen
  ctx.save();
  roundRectPath(ctx, x, y, w, h, 3);
  ctx.clip();
  ctx.fillStyle = "#efdcb6";
  ctx.fillRect(x, y, w, h);
  if (slipImg) {
    drawCoverImage(ctx, slipImg, x, y, w, h);
  }
  const sheen = ctx.createLinearGradient(x, y, x + w, y + h * 0.65);
  sheen.addColorStop(0, "rgba(182, 90, 17, 0.11)");
  sheen.addColorStop(0.35, "rgba(255, 255, 255, 0)");
  sheen.addColorStop(0.68, "rgba(255, 248, 214, 0.16)");
  sheen.addColorStop(1, "rgba(255, 181, 57, 0.09)");
  ctx.fillStyle = sheen;
  ctx.fillRect(x, y, w, h);
  ctx.restore();

  // Crisp subtle paper edge hairline
  roundRectPath(ctx, x, y, w, h, 3);
  ctx.strokeStyle =
    mode === "light" ? "rgba(148, 108, 56, 0.36)" : "rgba(240, 200, 138, 0.24)";
  ctx.lineWidth = 1;
  ctx.stroke();

  // Top formal lot inscription flanked by tapered arrows
  const inscriptionY = y + h * 0.132;
  const inscFontSize = Math.round(h * 0.052);
  ctx.font = `600 ${inscFontSize}px ${SLIP_FONT}`;
  ctx.fillStyle = "#3c1e0e";
  ctx.textBaseline = "middle";
  ctx.textAlign = "center";
  const inscW = drawTrackedText(ctx, data.inscription, x + w / 2, inscriptionY, inscFontSize * 0.1, "center");
  const arrowW = inscFontSize * 1.15;
  const arrowH = inscFontSize * 0.28;
  const arrowGap = inscFontSize * 0.52;
  drawTaperedArrow(ctx, x + w / 2 - inscW / 2 - arrowGap - arrowW, inscriptionY, arrowW, arrowH, "#9f592c", false);
  drawTaperedArrow(ctx, x + w / 2 + inscW / 2 + arrowGap + arrowW, inscriptionY, arrowW, arrowH, "#9f592c", true);

  // 4-line vertical poem (strictly right-to-left, dead-flush top alignment)
  const poemFontSize = Math.round(h * 0.062);
  ctx.font = `600 ${poemFontSize}px ${SLIP_FONT}`;
  ctx.fillStyle = "#27170d";
  ctx.textAlign = "center";
  ctx.textBaseline = "top";
  const leftMargin = x + w * 0.165;
  const rightMargin = x + w * 0.835;
  const colSpan = rightMargin - leftMargin;
  const startY = y + h * 0.242;
  const charPitch = h * 0.072;

  data.lot.poem.forEach((line, colIdx) => {
    const cx = rightMargin - (colSpan / 3) * colIdx;
    const chars = Array.from(line);
    chars.forEach((ch, rowIdx) => {
      ctx.fillText(ch, cx, startY + rowIdx * charPitch);
    });
  });

  // Authentic vermilion seal (omitted cleanly for ungraded lots 43–46)
  if (data.lot.grade) {
    const sealW = w * 0.215;
    const sealH = (sealW * 208) / 256;
    const sealCx = x + w * 0.805;
    const sealCy = y + h * 0.805;
    ctx.save();
    ctx.translate(sealCx, sealCy);
    ctx.rotate((-5 * Math.PI) / 180);
    ctx.globalCompositeOperation = "multiply";
    ctx.globalAlpha = 0.92;

    if (data.lot.grade === data.lot.level) {
      const engraved = getEngravedSeal(data.lot.level);
      if (engraved) {
        ctx.drawImage(engraved, -sealW / 2, -sealH / 2, sealW, sealH);
      }
    } else {
      // Custom multi-character grade seal (matching lot-seal.tsx SVG)
      const strokeW = Math.max(2, sealW * 0.047);
      roundRectPath(ctx, -sealW / 2 + strokeW / 2, -sealH / 2 + strokeW / 2, sealW - strokeW, sealH - strokeW, sealW * 0.07);
      ctx.strokeStyle = "#a02718";
      ctx.lineWidth = strokeW;
      ctx.stroke();

      ctx.fillStyle = "#a02718";
      ctx.font = `700 ${Math.round(sealW * 0.41)}px ${SLIP_FONT}`;
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText(data.lot.grade, 0, sealH * 0.03);
    }
    ctx.restore();
  }

  ctx.restore();
}

function drawOmamoriKnot(
  ctx: CanvasRenderingContext2D,
  cx: number,
  slipY: number,
  color: string,
) {
  ctx.save();
  ctx.strokeStyle = color;
  ctx.lineWidth = 2;
  ctx.lineCap = "round";
  ctx.lineJoin = "round";
  ctx.shadowColor = "rgba(62, 34, 16, 0.18)";
  ctx.shadowBlur = 4;
  ctx.shadowOffsetY = 2;

  // Upper silk hanging loop
  const loopBottomY = slipY - 1;
  ctx.beginPath();
  ctx.moveTo(cx, loopBottomY - 30);
  ctx.bezierCurveTo(cx - 11, loopBottomY - 30, cx - 15, loopBottomY - 19, cx - 9, loopBottomY - 12);
  ctx.lineTo(cx, loopBottomY);
  ctx.lineTo(cx + 9, loopBottomY - 12);
  ctx.bezierCurveTo(cx + 15, loopBottomY - 19, cx + 11, loopBottomY - 30, cx, loopBottomY - 30);
  ctx.stroke();

  // Central braided knot ring + side ears
  ctx.beginPath();
  ctx.arc(cx, loopBottomY - 1, 4.6, 0, Math.PI * 2);
  ctx.stroke();

  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.moveTo(cx - 8, loopBottomY - 1);
  ctx.bezierCurveTo(cx - 16, loopBottomY - 5, cx - 17, loopBottomY + 4, cx - 9, loopBottomY + 3);
  ctx.moveTo(cx + 8, loopBottomY - 1);
  ctx.bezierCurveTo(cx + 16, loopBottomY - 5, cx + 17, loopBottomY + 4, cx + 9, loopBottomY + 3);
  ctx.stroke();

  ctx.restore();
}

function drawElaborateBridge(
  ctx: CanvasRenderingContext2D,
  text: string,
  y: number,
  accent: string,
) {
  ctx.save();
  ctx.font = `600 14px ${SERIF_FONT}`;
  ctx.textBaseline = "middle";
  ctx.textAlign = "center";

  const tracking = 2.2;
  const textW = Array.from(text).reduce((sum, ch) => sum + ctx.measureText(ch).width, 0) +
    Math.max(0, Array.from(text).length - 1) * tracking;
  const halfText = textW / 2;
  const cx = DESIGN_W / 2;
  const diamondOffset = halfText + 18;
  const lineStart = diamondOffset + 12;
  const lineEnd = 266;

  // Tapering hairlines
  const leftGrad = ctx.createLinearGradient(cx - lineEnd, y, cx - lineStart, y);
  leftGrad.addColorStop(0, hexToRgba(accent, 0));
  leftGrad.addColorStop(1, hexToRgba(accent, 0.44));
  ctx.strokeStyle = leftGrad;
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(cx - lineEnd, y);
  ctx.lineTo(cx - lineStart, y);
  ctx.stroke();

  const rightGrad = ctx.createLinearGradient(cx + lineStart, y, cx + lineEnd, y);
  rightGrad.addColorStop(0, hexToRgba(accent, 0.44));
  rightGrad.addColorStop(1, hexToRgba(accent, 0));
  ctx.strokeStyle = rightGrad;
  ctx.beginPath();
  ctx.moveTo(cx + lineStart, y);
  ctx.lineTo(cx + lineEnd, y);
  ctx.stroke();

  // Tiny hollow rotated diamond marks
  for (const dx of [-diamondOffset, diamondOffset]) {
    ctx.save();
    ctx.translate(cx + dx, y);
    ctx.rotate(Math.PI / 4);
    ctx.strokeStyle = hexToRgba(accent, 0.72);
    ctx.lineWidth = 1;
    ctx.strokeRect(-3, -3, 6, 6);
    ctx.restore();
  }

  // Centered bridge label
  ctx.fillStyle = accent;
  drawTrackedText(ctx, text, cx, y, tracking, "center");
  ctx.restore();
}

function drawElaboratePlaque(
  ctx: CanvasRenderingContext2D,
  data: LotShareData,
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

  // Soft warm paper elevation shadow
  ctx.save();
  ctx.shadowColor = "rgba(62, 40, 18, 0.14)";
  ctx.shadowBlur = 28;
  ctx.shadowOffsetY = 12;
  ctx.fillStyle = theme.plaqueBg;
  roundRectPath(ctx, x, y, w, h, 3);
  ctx.fill();
  ctx.restore();

  // Outer border
  roundRectPath(ctx, x, y, w, h, 3);
  ctx.fillStyle = theme.plaqueBg;
  ctx.fill();
  ctx.strokeStyle = theme.plaqueBorder;
  ctx.lineWidth = 1;
  ctx.stroke();

  // Inset double hairline
  roundRectPath(ctx, x + 5, y + 5, w - 10, h - 10, 2);
  ctx.strokeStyle = hexToRgba(theme.goldAccent, 0.34);
  ctx.lineWidth = 0.9;
  ctx.stroke();

  // Corner L-ticks
  const tick = 10;
  ctx.strokeStyle = hexToRgba(theme.accent, 0.56);
  ctx.lineWidth = 1.2;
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

  // Header: circular avatar + 上玄月 · 上上 + subtle 解签 tag
  const padX = 28;
  const headerY = y + 40;
  drawCircularAvatar(ctx, avatarImg, x + padX + 21, headerY, 21, hexToRgba(theme.accent, 0.68), 1.5);

  ctx.font = `600 14.5px ${SERIF_FONT}`;
  ctx.fillStyle = theme.accent;
  ctx.textBaseline = "middle";
  ctx.textAlign = "left";
  drawTrackedText(ctx, "上玄月 · 上上", x + padX + 54, headerY, 2.6, "left");

  ctx.font = `400 12px ${SANS_FONT}`;
  ctx.fillStyle = theme.subtext;
  ctx.textAlign = "right";
  ctx.fillText("解签", x + w - padX, headerY);

  // Headline quote
  let textY = y + 78;
  ctx.font = `600 23px ${SERIF_FONT}`;
  ctx.fillStyle = theme.ink;
  ctx.textAlign = "left";
  ctx.textBaseline = "top";
  const quoteLineH = 32;
  for (const line of quoteLines) {
    ctx.fillText(line, x + padX, textY);
    textY += quoteLineH;
  }

  // Straightforward whisper
  if (whisperLines.length > 0) {
    textY += 6;
    ctx.font = `400 15px ${SERIF_FONT}`;
    ctx.fillStyle = theme.subtext;
    const whisperLineH = 25;
    for (const line of whisperLines) {
      ctx.fillText(line, x + padX, textY);
      textY += whisperLineH;
    }
  }

  ctx.restore();
}

function renderElaborateLot(
  ctx: CanvasRenderingContext2D,
  data: LotShareData,
  assets: {
    bgImg: HTMLImageElement | null;
    slipImg: HTMLImageElement | null;
    stickImg: HTMLImageElement | null;
    avatarImg: HTMLImageElement | null;
  },
) {
  const { theme } = data;
  ctx.fillStyle = theme.baseBg;
  ctx.fillRect(0, 0, DESIGN_W, DESIGN_H);

  if (assets.bgImg) {
    drawCoverImage(ctx, assets.bgImg, 0, 0, DESIGN_W, DESIGN_H);
  }

  // Measure plaque text first so layout solver distributes vertical space cleanly.
  const boxX = 60;
  const boxW = 600;
  const innerW = boxW - 56;

  ctx.font = `600 23px ${SERIF_FONT}`;
  const quoteText = data.quote ? `「${data.quote.replace(/^「|」$/gu, "")}」` : "";
  const quoteLines = wrapText(ctx, quoteText, innerW, 2);

  ctx.font = `400 15px ${SERIF_FONT}`;
  const whisperLines = data.whisper ? wrapText(ctx, data.whisper, innerW, 2) : [];

  const quoteBlockH = quoteLines.length * 32;
  const whisperBlockH = whisperLines.length > 0 ? 6 + whisperLines.length * 25 : 0;
  const boxH = 78 + quoteBlockH + whisperBlockH + 22;

  const layout = computeLotElaborateLayout({
    hasQuestion: data.showQuestion && !!data.questionLine,
    boxH,
  });

  // Optional top question line
  if (data.showQuestion && data.questionLine) {
    ctx.save();
    ctx.font = `400 14.5px ${SANS_FONT}`;
    ctx.fillStyle = theme.questionColor;
    ctx.textBaseline = "middle";
    drawTrackedText(ctx, data.questionLine, DESIGN_W / 2, 54, 1.3, "center");
    ctx.restore();
  }

  // Braided omamori silk mounting knot directly above the slip
  drawOmamoriKnot(ctx, DESIGN_W / 2, layout.slipY, theme.accent);

  // Subtle angled bamboo stick peeking cleanly behind left flank of the slip
  if (assets.stickImg) {
    ctx.save();
    const stickH = 278;
    const stickW = (stickH * (assets.stickImg.naturalWidth || 1024)) /
      (assets.stickImg.naturalHeight || 1536);
    const pivotX = layout.slipX - 10;
    const pivotY = layout.slipY + 286;
    ctx.translate(pivotX, pivotY);
    ctx.rotate((-11 * Math.PI) / 180);
    ctx.shadowColor = "rgba(74, 46, 20, 0.22)";
    ctx.shadowBlur = 12;
    ctx.shadowOffsetY = 6;
    ctx.drawImage(assets.stickImg, -stickW * 0.56, -stickH, stickW, stickH);
    ctx.restore();
  }

  // Hero fortune slip with authentic vertical poem & engraved vermilion seal
  drawFortuneSlip(
    ctx,
    data,
    assets.slipImg,
    layout.slipX,
    layout.slipY,
    layout.slipW,
    layout.slipH,
    "light",
  );

  // Bridge metadata divider (no pill badges)
  if (data.metaLine) {
    drawElaborateBridge(ctx, data.metaLine, layout.bridgeY, theme.accent);
  }

  // Antique ivory-silk dialogue plaque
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

function renderSimpleLot(
  ctx: CanvasRenderingContext2D,
  data: LotShareData,
  assets: {
    slipImg: HTMLImageElement | null;
    avatarImg: HTMLImageElement | null;
  },
) {
  const { theme } = data;

  // Measure simple reading box height before solving vertical rhythm.
  const boxX = 68;
  const boxW = 584;
  const labelW = 48;
  const textMaxW = boxW - 52 - labelW;

  ctx.font = `400 14.5px ${SERIF_FONT}`;
  const poemLines = wrapText(ctx, data.poemSummary, textMaxW, 2);
  ctx.font = `400 15px ${SERIF_FONT}`;
  const readingLines = wrapText(ctx, data.simpleReading, textMaxW, 3);

  const poemH = poemLines.length * 24;
  const readingH = readingLines.length * 25;
  const readingBoxH = 20 + poemH + 22 + readingH + 20;

  const layout = computeLotSimpleLayout({
    hasQuestion: data.showQuestion && !!data.questionLine,
    readingBoxH,
  });

  // 1. Deep water-town night gradient + tier-tuned radial lantern bloom
  const bgGrad = ctx.createLinearGradient(0, 0, 0, DESIGN_H);
  bgGrad.addColorStop(0, "#07101d");
  bgGrad.addColorStop(0.52, "#0b1829");
  bgGrad.addColorStop(1, "#091321");
  ctx.fillStyle = bgGrad;
  ctx.fillRect(0, 0, DESIGN_W, DESIGN_H);

  const bloom = ctx.createRadialGradient(
    DESIGN_W / 2,
    layout.slipCenterY,
    24,
    DESIGN_W / 2,
    layout.slipCenterY,
    380,
  );
  bloom.addColorStop(0, theme.simpleGlow);
  bloom.addColorStop(0.55, "rgba(196, 114, 54, 0.05)");
  bloom.addColorStop(1, "rgba(7, 16, 29, 0)");
  ctx.fillStyle = bloom;
  ctx.fillRect(0, 0, DESIGN_W, DESIGN_H);

  // 2. Deterministic floating warm specks
  const rand = seededRandom(data.lot.number * 97 + 131);
  for (let i = 0; i < 42; i++) {
    const sx = 42 + rand() * (DESIGN_W - 84);
    const sy = 42 + rand() * (DESIGN_H - 84);
    const dist = Math.hypot(sx - DESIGN_W / 2, sy - layout.slipCenterY);
    if (dist < 185) continue;
    const r = 0.8 + rand() * 1.4;
    const alpha = 0.14 + rand() * 0.34;
    ctx.fillStyle = `rgba(247, 211, 150, ${alpha.toFixed(3)})`;
    ctx.beginPath();
    ctx.arc(sx, sy, r, 0, Math.PI * 2);
    ctx.fill();
  }

  // 3. Three concentric calm water-ripple rings + 4 cardinal ticks
  const cx = DESIGN_W / 2;
  const cy = layout.slipCenterY;
  const ringSpecs = [
    { r: 218, alpha: 0.13, dash: [] as number[] },
    { r: 264, alpha: 0.10, dash: [4, 6] },
    { r: 308, alpha: 0.06, dash: [] as number[] },
  ];
  for (const spec of ringSpecs) {
    ctx.save();
    ctx.strokeStyle = `rgba(240, 200, 136, ${spec.alpha})`;
    ctx.lineWidth = 0.9;
    ctx.setLineDash(spec.dash);
    ctx.beginPath();
    ctx.arc(cx, cy, spec.r, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }

  ctx.save();
  ctx.strokeStyle = "rgba(240, 200, 136, 0.26)";
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(cx, cy - 274);
  ctx.lineTo(cx, cy - 254);
  ctx.moveTo(cx, cy + 254);
  ctx.lineTo(cx, cy + 274);
  ctx.moveTo(cx - 274, cy);
  ctx.lineTo(cx - 254, cy);
  ctx.moveTo(cx + 254, cy);
  ctx.lineTo(cx + 274, cy);
  ctx.stroke();
  ctx.restore();

  // 4. Double hairline gold outer frame
  ctx.save();
  ctx.strokeStyle = "rgba(230, 196, 140, 0.28)";
  ctx.lineWidth = 1;
  ctx.strokeRect(24, 24, DESIGN_W - 48, DESIGN_H - 48);
  ctx.strokeStyle = "rgba(230, 196, 140, 0.14)";
  ctx.lineWidth = 0.9;
  ctx.strokeRect(32, 32, DESIGN_W - 64, DESIGN_H - 64);
  ctx.restore();

  // 5. Optional top question line
  if (data.showQuestion && data.questionLine) {
    ctx.save();
    ctx.font = `400 14.5px ${SANS_FONT}`;
    ctx.fillStyle = "#d8ccb8";
    ctx.textBaseline = "middle";
    drawTrackedText(ctx, data.questionLine, DESIGN_W / 2, 54, 1.2, "center");
    ctx.restore();
  }

  // 6. Hero fortune slip
  drawFortuneSlip(
    ctx,
    data,
    assets.slipImg,
    layout.slipX,
    layout.slipY,
    layout.slipW,
    layout.slipH,
    "dark",
  );

  // 7. Centered identity block
  const idTitle = data.gradeLabel ? `${data.inscription} · ${data.gradeLabel}` : data.inscription;
  const idSub = data.storyTitle
    ? `${data.storyKind}「${data.storyTitle}」 · 一支竹签，四句签诗`
    : "一支竹签，四句签诗";

  ctx.save();
  ctx.font = `600 24px ${SERIF_FONT}`;
  ctx.fillStyle = "#f5deb3";
  ctx.textBaseline = "top";
  drawTrackedText(ctx, idTitle, DESIGN_W / 2, layout.identityY + 4, 3.2, "center");

  ctx.font = `400 13.5px ${SERIF_FONT}`;
  ctx.fillStyle = "#c8c0b2";
  drawTrackedText(ctx, idSub, DESIGN_W / 2, layout.identityY + 40, 1.6, "center");
  ctx.restore();

  // 8. Calm dark reading box
  const boxY = layout.readingBoxY;
  ctx.save();
  roundRectPath(ctx, boxX, boxY, boxW, readingBoxH, 3);
  ctx.fillStyle = "rgba(11, 20, 34, 0.74)";
  ctx.fill();
  ctx.strokeStyle = "rgba(235, 198, 138, 0.24)";
  ctx.lineWidth = 1;
  ctx.stroke();

  const textX = boxX + 26 + labelW;
  let cursorY = boxY + 20;

  ctx.font = `600 13px ${SERIF_FONT}`;
  ctx.fillStyle = "#efc98a";
  ctx.textAlign = "left";
  ctx.textBaseline = "top";
  ctx.fillText("签诗", boxX + 26, cursorY + 3);

  ctx.font = `400 14.5px ${SERIF_FONT}`;
  ctx.fillStyle = "#ede4d3";
  for (const line of poemLines) {
    ctx.fillText(line, textX, cursorY);
    cursorY += 24;
  }

  // Row hairline separator
  const divY = cursorY + 11;
  ctx.strokeStyle = "rgba(235, 198, 138, 0.16)";
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(boxX + 26, divY);
  ctx.lineTo(boxX + boxW - 26, divY);
  ctx.stroke();

  cursorY = divY + 11;
  ctx.font = `600 13px ${SERIF_FONT}`;
  ctx.fillStyle = "#efc98a";
  ctx.fillText("上上", boxX + 26, cursorY + 3);

  ctx.font = `400 15px ${SERIF_FONT}`;
  ctx.fillStyle = "#fff4df";
  for (const line of readingLines) {
    ctx.fillText(line, textX, cursorY);
    cursorY += 25;
  }
  ctx.restore();

  // 9. Bottom centered signature (ONLY avatar + 上玄月 · 上上)
  const footerCy = layout.footerY + layout.footerH / 2;
  ctx.save();
  ctx.font = `400 14.5px ${SERIF_FONT}`;
  const sigText = "上玄月 · 上上";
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
    "rgba(242, 202, 138, 0.58)",
    1.1,
  );
  ctx.fillStyle = "#f0d4a2";
  ctx.textBaseline = "middle";
  drawTrackedText(ctx, sigText, startX + avatarR * 2 + gap, footerCy, sigTracking, "left");
  ctx.restore();
}

export async function renderLotShareBlob(
  visit: Visit,
  options: { showQuestion: boolean; style?: LotShareStyle },
): Promise<Blob> {
  const style: LotShareStyle = options.style ?? "elaborate";
  const data = buildLotShareData(visit, options.showQuestion);
  if (!data) {
    throw new Error("当前记录不是摇签结果，暂不支持生成分享图。");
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
    const [slipImg, avatarImg] = await Promise.all([
      loadImage(data.slipSrc),
      loadImage(data.avatarSrc),
    ]);
    renderSimpleLot(ctx, data, { slipImg, avatarImg });
  } else {
    const [bgImg, slipImg, stickImg, avatarImg] = await Promise.all([
      loadImage(data.theme.bgSrc),
      loadImage(data.slipSrc),
      loadImage(data.stickSrc),
      loadImage(data.avatarSrc),
    ]);
    renderElaborateLot(ctx, data, { bgImg, slipImg, stickImg, avatarImg });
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
