import { buildTarotShareData, type TarotShareData, type TarotShareStyle } from "../../lib/game/share-tarot";
import type { Visit } from "../../lib/game/visit";

const DESIGN_W = 720;
const DESIGN_H = 960;
const EXPORT_SCALE = 1.5; // 1080 x 1440 PNG

const SERIF_FONT = '"Songti SC", "STSong", "Noto Serif CJK SC", "Source Han Serif SC", serif';
const SANS_FONT = '"PingFang SC", "Hiragino Sans GB", "Microsoft YaHei", "Noto Sans SC", sans-serif';
const CARD_FONT = '"Tarot Card Song", "Songti SC", "STSong", serif';

const NO_LINE_START = /^[，。！？；：、）】》」』”’.,!?;:)\]]/u;

function clamp(value: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, value));
}

export interface ElaborateLayout {
  cardW: number;
  cardH: number;
  cardX: number;
  cardY: number;
  titleY: number;
  kwY: number;
  sumY: number;
  identityBottom: number;
  bridgeY: number;
  bridgeGap: number;
  boxY: number;
  bottomMargin: number;
}

/**
 * Pure, DOM-free vertical rhythm solver for the elaborate (Mucha miniature) poster.
 * Guarantees cardY + cardH + identitySpan + bridgeGap + boxH + bottomMargin === 960.
 */
export function computeElaborateLayout(params: {
  hasQuestion: boolean;
  baseLineCount: number;
  boxH: number;
}): ElaborateLayout {
  const { hasQuestion, baseLineCount, boxH } = params;
  const cardW = 356;
  const cardH = 534;
  const cardX = 182;

  const topFloor = hasQuestion ? 60 : 48;
  const titleOffset = 40;
  const kwOffset = 24;
  const sumOffset = 22;
  const baseLineStep = 19;
  const identitySpan =
    titleOffset + kwOffset + sumOffset + Math.max(0, baseLineCount - 1) * baseLineStep + 5;

  const avail = DESIGN_H - topFloor - cardH - identitySpan - boxH;
  const bridgeGap0 = clamp(Math.round(avail * 0.28), 24, 38);
  const bottomMargin0 = clamp(Math.round(avail * 0.34), 26, 48);
  const gapAbove0 = avail - bridgeGap0 - bottomMargin0;
  const cardY = clamp(topFloor + gapAbove0, hasQuestion ? 88 : 84, hasQuestion ? 122 : 118);

  const rem = DESIGN_H - cardY - cardH - identitySpan - boxH;
  const bridgeGap = clamp(Math.round(rem * 0.44), 24, 40);
  const bottomMargin = rem - bridgeGap;
  const boxY = cardY + cardH + identitySpan + bridgeGap;

  const titleY = cardY + cardH + titleOffset;
  const kwY = titleY + kwOffset;
  const sumY = kwY + sumOffset;
  const identityBottom = cardY + cardH + identitySpan;
  const bridgeY = identityBottom + bridgeGap / 2;

  return {
    cardW,
    cardH,
    cardX,
    cardY,
    titleY,
    kwY,
    sumY,
    identityBottom,
    bridgeY,
    bridgeGap,
    boxY,
    bottomMargin,
  };
}

export interface SimpleLayout {
  topEnd: number;
  cardW: number;
  cardH: number;
  cardX: number;
  cardY: number;
  cardCenterY: number;
  identityY: number;
  identityH: number;
  readingBoxY: number;
  readingBoxH: number;
  footerY: number;
  footerH: number;
  bottomMargin: number;
  gapTopCard: number;
  gapCardId: number;
  gapIdBox: number;
  gapBoxFooter: number;
}

/**
 * Pure, DOM-free vertical rhythm solver for the simple (Option A star altar) poster.
 * Guarantees exact vertical fill to 960px with zero element overlap.
 */
export function computeSimpleLayout(params: {
  hasQuestion: boolean;
  readingBoxH: number;
}): SimpleLayout {
  const { hasQuestion, readingBoxH } = params;
  const topEnd = hasQuestion ? 78 : 56;
  const identityH = 74;
  const footerH = 38;
  const bottomMargin = 36;

  let cardH = 456;
  let cardW = 304;
  let free = DESIGN_H - topEnd - cardH - identityH - readingBoxH - footerH - bottomMargin;
  if (free < 64) {
    cardH = Math.max(416, cardH - (64 - free));
    cardW = Math.round((cardH * 2) / 3);
    free = DESIGN_H - topEnd - cardH - identityH - readingBoxH - footerH - bottomMargin;
  }

  const gapTopCard = Math.round(free * 0.28);
  const gapCardId = Math.round(free * 0.22);
  const gapIdBox = Math.round(free * 0.26);
  const gapBoxFooter = free - gapTopCard - gapCardId - gapIdBox;

  const cardX = Math.round((DESIGN_W - cardW) / 2);
  const cardY = topEnd + gapTopCard;
  const cardCenterY = cardY + cardH / 2;
  const identityY = cardY + cardH + gapCardId;
  const readingBoxY = identityY + identityH + gapIdBox;
  const footerY = readingBoxY + readingBoxH + gapBoxFooter;

  return {
    topEnd,
    cardW,
    cardH,
    cardX,
    cardY,
    cardCenterY,
    identityY,
    identityH,
    readingBoxY,
    readingBoxH,
    footerY,
    footerH,
    bottomMargin,
    gapTopCard,
    gapCardId,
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
    document.fonts.load(`500 20px "Tarot Card Song"`),
    document.fonts.ready,
  ]).then(() => {});
  await Promise.race([loading, timeout]);
}

function roundRectPath(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) {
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

function drawDiamondStar(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  r: number,
  fill: string,
) {
  const inner = r * 0.3;
  ctx.save();
  ctx.fillStyle = fill;
  ctx.beginPath();
  ctx.moveTo(cx, cy - r);
  ctx.lineTo(cx + inner, cy - inner);
  ctx.lineTo(cx + r, cy);
  ctx.lineTo(cx + inner, cy + inner);
  ctx.lineTo(cx, cy + r);
  ctx.lineTo(cx - inner, cy + inner);
  ctx.lineTo(cx - r, cy);
  ctx.lineTo(cx - inner, cy - inner);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

function drawCrescent(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  r: number,
  color: string,
  flipped = false,
) {
  ctx.save();
  ctx.translate(cx, cy);
  const s = r / 10;
  ctx.scale(flipped ? -s : s, s);
  ctx.beginPath();
  ctx.arc(0, 0, 7.6, 0.35 * Math.PI, 1.65 * Math.PI, false);
  ctx.quadraticCurveTo(-2.5, 0, 3.4, 6.8);
  ctx.closePath();
  ctx.fillStyle = hexToRgba(color, 0.22);
  ctx.fill();
  ctx.strokeStyle = hexToRgba(color, 0.92);
  ctx.lineWidth = 1.45;
  ctx.lineJoin = "round";
  ctx.stroke();
  ctx.restore();
}

function hexToRgba(hex: string, alpha: number): string {
  const clean = hex.replace("#", "");
  if (clean.length !== 6) return `rgba(240, 215, 166, ${alpha})`;
  const n = parseInt(clean, 16);
  const r = (n >> 16) & 255;
  const g = (n >> 8) & 255;
  const b = n & 255;
  return `rgba(${r}, ${g}, ${b}, ${alpha})`;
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

function drawTrackedTitleWithGoldDot(
  ctx: CanvasRenderingContext2D,
  text: string,
  x: number,
  y: number,
  tracking: number,
  textColor: string,
  dotColor: string,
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
    const ch = chars[i];
    ctx.fillStyle = ch === "·" ? dotColor : textColor;
    ctx.fillText(ch, cursor, y);
    cursor += ctx.measureText(ch).width + (i < chars.length - 1 ? tracking : 0);
  }
  ctx.textAlign = prevAlign;
  return totalWidth;
}

function measureTrackedText(ctx: CanvasRenderingContext2D, text: string, tracking: number): number {
  const chars = Array.from(text);
  return (
    chars.reduce((sum, ch) => sum + ctx.measureText(ch).width, 0) +
    Math.max(0, chars.length - 1) * tracking
  );
}

function wrapText(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number,
  maxLines: number,
  tracking = 0,
): string[] {
  const chars = Array.from(text.trim());
  if (!chars.length) return [];
  const lines: string[] = [];
  let current = "";

  for (let i = 0; i < chars.length; i++) {
    const ch = chars[i];
    if (ch === "\n") {
      lines.push(current);
      current = "";
      if (lines.length === maxLines) break;
      continue;
    }
    const candidate = current + ch;
    const width = tracking ? measureTrackedText(ctx, candidate, tracking) : ctx.measureText(candidate).width;
    if (width <= maxWidth || !current) {
      current = candidate;
    } else if (NO_LINE_START.test(ch) && current.length > 0) {
      current = candidate;
    } else {
      lines.push(current);
      current = ch;
      if (lines.length === maxLines) {
        const lastIdx = lines.length - 1;
        const last = Array.from(lines[lastIdx]);
        while (last.length > 1) {
          const withEllipsis = last.join("").replace(/[，,、；;：:\s]+$/u, "") + "…";
          const w = tracking
            ? measureTrackedText(ctx, withEllipsis, tracking)
            : ctx.measureText(withEllipsis).width;
          if (w <= maxWidth) {
            lines[lastIdx] = withEllipsis;
            break;
          }
          last.pop();
        }
        return lines;
      }
    }
  }
  if (current && lines.length < maxLines) {
    lines.push(current);
  }
  return lines;
}

function drawCornerScroll(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  sx: number,
  sy: number,
  color: string,
) {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(sx, sy);
  ctx.strokeStyle = hexToRgba(color, 0.72);
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(0, 13);
  ctx.quadraticCurveTo(0, 0, 13, 0);
  ctx.moveTo(0, 7);
  ctx.quadraticCurveTo(7, 7, 7, 0);
  ctx.stroke();
  ctx.fillStyle = hexToRgba(color, 0.85);
  ctx.beginPath();
  ctx.arc(3.5, 3.5, 1.05, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function drawArchClasp(
  ctx: CanvasRenderingContext2D,
  cy: number,
  baseBg: string,
  accent: string,
) {
  ctx.beginPath();
  ctx.moveTo(332, cy);
  ctx.quadraticCurveTo(360, cy - 8, 388, cy);
  ctx.quadraticCurveTo(360, cy + 8, 332, cy);
  ctx.closePath();
  ctx.fillStyle = hexToRgba(baseBg, 0.76);
  ctx.fill();
  ctx.strokeStyle = hexToRgba(accent, 0.6);
  ctx.lineWidth = 0.8;
  ctx.stroke();

  ctx.fillStyle = hexToRgba(accent, 0.92);
  ctx.beginPath();
  ctx.arc(360, cy, 2.2, 0, Math.PI * 2);
  ctx.fill();
}

function drawOuterFrame(ctx: CanvasRenderingContext2D, data: TarotShareData) {
  const { accent, baseBg } = data.theme;
  ctx.save();
  ctx.strokeStyle = hexToRgba(accent, 0.34);
  ctx.lineWidth = 0.9;
  ctx.strokeRect(10, 10, DESIGN_W - 20, DESIGN_H - 20);

  ctx.strokeStyle = hexToRgba(accent, 0.16);
  ctx.lineWidth = 0.6;
  ctx.strokeRect(15, 15, DESIGN_W - 30, DESIGN_H - 30);

  // Corner L brackets
  ctx.strokeStyle = hexToRgba(accent, 0.72);
  ctx.lineWidth = 1.2;
  const corners: [number, number, number, number][] = [
    [10, 10, 1, 1],
    [DESIGN_W - 10, 10, -1, 1],
    [10, DESIGN_H - 10, 1, -1],
    [DESIGN_W - 10, DESIGN_H - 10, -1, -1],
  ];
  for (const [cx, cy, dx, dy] of corners) {
    ctx.beginPath();
    ctx.moveTo(cx, cy + dy * 16);
    ctx.lineTo(cx, cy);
    ctx.lineTo(cx + dx * 16, cy);
    ctx.stroke();
    drawDiamondStar(ctx, cx, cy, 5.5, hexToRgba(accent, 0.85));
  }

  // Symmetric top & bottom arch diamond clasps
  drawArchClasp(ctx, 10, baseBg, accent);
  drawArchClasp(ctx, DESIGN_H - 10, baseBg, accent);
  ctx.restore();
}

function drawCardOverlayLabels(
  ctx: CanvasRenderingContext2D,
  data: TarotShareData,
  cardW: number,
  cardH: number,
) {
  ctx.save();
  ctx.fillStyle = "#594020";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";

  const numY = (data.artwork.numberY / 1536) * cardH;
  ctx.font = `500 ${cardW * 0.042}px ${CARD_FONT}`;
  ctx.fillText(data.card.numeral, cardW / 2, numY);

  const titleY = (data.artwork.titleY / 1536) * cardH;
  ctx.font = `500 ${cardW * 0.0576}px ${CARD_FONT}`;
  ctx.fillText(data.card.name, cardW / 2, titleY);
  ctx.restore();
}

function drawCardArt(
  ctx: CanvasRenderingContext2D,
  data: TarotShareData,
  cardImg: HTMLImageElement | null,
  cardX: number,
  cardY: number,
  cardW: number,
  cardH: number,
  radius: number,
) {
  ctx.save();
  roundRectPath(ctx, cardX, cardY, cardW, cardH, radius);
  ctx.clip();
  ctx.translate(cardX + cardW / 2, cardY + cardH / 2);
  if (data.reversed) ctx.rotate(Math.PI);
  ctx.translate(-cardW / 2, -cardH / 2);

  if (cardImg) {
    drawCoverImage(ctx, cardImg, 0, 0, cardW, cardH);
  } else {
    const fallback = ctx.createRadialGradient(cardW / 2, cardH * 0.4, 20, cardW / 2, cardH / 2, cardH * 0.7);
    fallback.addColorStop(0, "#26465b");
    fallback.addColorStop(1, "#0e1b2a");
    ctx.fillStyle = fallback;
    ctx.fillRect(0, 0, cardW, cardH);
  }
  drawCardOverlayLabels(ctx, data, cardW, cardH);
  ctx.restore();
}

function drawGalleryCornerMarks(
  ctx: CanvasRenderingContext2D,
  cardX: number,
  cardY: number,
  cardW: number,
  cardH: number,
  accent: string,
) {
  const offset = 5;
  const arm = 9;
  const corners: [number, number, number, number][] = [
    [cardX - offset, cardY - offset, 1, 1],
    [cardX + cardW + offset, cardY - offset, -1, 1],
    [cardX - offset, cardY + cardH + offset, 1, -1],
    [cardX + cardW + offset, cardY + cardH + offset, -1, -1],
  ];
  ctx.save();
  ctx.strokeStyle = hexToRgba(accent, 0.36);
  ctx.lineWidth = 0.9;
  for (const [cx, cy, dx, dy] of corners) {
    ctx.beginPath();
    ctx.moveTo(cx, cy + dy * arm);
    ctx.lineTo(cx, cy);
    ctx.lineTo(cx + dx * arm, cy);
    ctx.stroke();
  }
  ctx.restore();
}

function drawCelestialBridge(
  ctx: CanvasRenderingContext2D,
  bridgeY: number,
  accent: string,
  reversed: boolean,
) {
  const cx = DESIGN_W / 2;
  ctx.save();

  // Left fading hairline: 360 - 18 -> 360 - 156
  const leftGrad = ctx.createLinearGradient(cx - 18, bridgeY, cx - 156, bridgeY);
  leftGrad.addColorStop(0, hexToRgba(accent, 0.48));
  leftGrad.addColorStop(1, hexToRgba(accent, 0));
  ctx.strokeStyle = leftGrad;
  ctx.lineWidth = 0.85;
  ctx.beginPath();
  ctx.moveTo(cx - 18, bridgeY);
  ctx.lineTo(cx - 156, bridgeY);
  ctx.stroke();

  // Right fading hairline: 360 + 18 -> 360 + 156
  const rightGrad = ctx.createLinearGradient(cx + 18, bridgeY, cx + 156, bridgeY);
  rightGrad.addColorStop(0, hexToRgba(accent, 0.48));
  rightGrad.addColorStop(1, hexToRgba(accent, 0));
  ctx.strokeStyle = rightGrad;
  ctx.lineWidth = 0.85;
  ctx.beginPath();
  ctx.moveTo(cx + 18, bridgeY);
  ctx.lineTo(cx + 156, bridgeY);
  ctx.stroke();

  // Side micro dots
  ctx.fillStyle = hexToRgba(accent, 0.72);
  ctx.beginPath();
  ctx.arc(cx - 16, bridgeY, 1.4, 0, Math.PI * 2);
  ctx.arc(cx + 16, bridgeY, 1.4, 0, Math.PI * 2);
  ctx.fill();

  // Center mini crescent: upright vs horizontally mirrored for reversed cards
  drawCrescent(ctx, cx, bridgeY, 6.2, accent, reversed);
  ctx.restore();
}

function drawElaboratePoster(
  ctx: CanvasRenderingContext2D,
  data: TarotShareData,
  bgImg: HTMLImageElement | null,
  cardImg: HTMLImageElement | null,
  avatarImg: HTMLImageElement | null,
) {
  const { theme } = data;

  // 1. Base solid fallback + full-bleed Mucha miniature background
  ctx.fillStyle = theme.baseBg;
  ctx.fillRect(0, 0, DESIGN_W, DESIGN_H);
  if (bgImg) {
    drawCoverImage(ctx, bgImg, 0, 0, DESIGN_W, DESIGN_H);
  }

  // 2. Directional scrim keeping sides & halo crisp, deepening lower third smoothly from 0.58
  const vScrim = ctx.createLinearGradient(0, 0, 0, DESIGN_H);
  vScrim.addColorStop(0, `rgba(${theme.scrimRgb}, 0.56)`);
  vScrim.addColorStop(0.1, `rgba(${theme.scrimRgb}, 0.14)`);
  vScrim.addColorStop(0.24, `rgba(${theme.scrimRgb}, 0)`);
  vScrim.addColorStop(0.58, `rgba(${theme.scrimRgb}, 0)`);
  vScrim.addColorStop(0.69, `rgba(${theme.scrimRgb}, 0.52)`);
  vScrim.addColorStop(0.84, `rgba(${theme.scrimRgb}, 0.84)`);
  vScrim.addColorStop(1, `rgba(${theme.scrimRgb}, 0.92)`);
  ctx.fillStyle = vScrim;
  ctx.fillRect(0, 0, DESIGN_W, DESIGN_H);

  const vignette = ctx.createRadialGradient(360, 390, 190, 360, 390, 560);
  vignette.addColorStop(0, `rgba(${theme.scrimRgb}, 0)`);
  vignette.addColorStop(1, `rgba(${theme.scrimRgb}, 0.34)`);
  ctx.fillStyle = vignette;
  ctx.fillRect(0, 0, DESIGN_W, DESIGN_H);

  // 3. Delicate outer Art Nouveau border with mirrored bottom arch clasp
  drawOuterFrame(ctx, data);

  // 4. Optional top question pill (nothing drawn when hidden so the crown breathes)
  const hasQuestion = Boolean(data.showQuestion && data.questionLine);
  if (hasQuestion) {
    ctx.save();
    ctx.font = `400 13.5px ${SERIF_FONT}`;
    ctx.textBaseline = "middle";
    const textW = measureTrackedText(ctx, data.questionLine, 1.1);
    const showFlankStars = textW + 64 < DESIGN_W - 120;
    const pillRx = Math.min(310, Math.max(130, textW / 2 + (showFlankStars ? 42 : 34)));
    const pillCy = 46;

    ctx.save();
    ctx.translate(DESIGN_W / 2, pillCy);
    ctx.scale(pillRx, 18);
    const halo = ctx.createRadialGradient(0, 0, 0, 0, 0, 1);
    halo.addColorStop(0, `rgba(${theme.scrimRgb}, 0.9)`);
    halo.addColorStop(0.65, `rgba(${theme.scrimRgb}, 0.68)`);
    halo.addColorStop(1, `rgba(${theme.scrimRgb}, 0)`);
    ctx.fillStyle = halo;
    ctx.beginPath();
    ctx.arc(0, 0, 1, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    ctx.shadowColor = "rgba(0, 0, 0, 0.85)";
    ctx.shadowBlur = 10;
    ctx.shadowOffsetY = 2;
    ctx.fillStyle = "#f5f6ff";
    drawTrackedText(ctx, data.questionLine, DESIGN_W / 2, pillCy, 1.1, "center");

    if (showFlankStars) {
      ctx.shadowColor = "transparent";
      ctx.shadowBlur = 0;
      const starOffset = textW / 2 + 14;
      drawDiamondStar(ctx, DESIGN_W / 2 - starOffset, pillCy, 3.2, hexToRgba(theme.accent, 0.85));
      drawDiamondStar(ctx, DESIGN_W / 2 + starOffset, pillCy, 3.2, hexToRgba(theme.accent, 0.85));
    }
    ctx.restore();
  }

  // Pre-measure dialogue plaque and base meaning so the vertical rhythm solver balances everything.
  const boxX = 46;
  const boxW = DESIGN_W - 92; // 628
  const padX = 26;
  const padY = 18;
  const avatarOuter = 66;
  const avatarGap = 20;
  const textX = boxX + padX + avatarOuter + avatarGap;
  const textW = boxX + boxW - padX - textX;

  ctx.font = `600 20px ${SERIF_FONT}`;
  const quoteText = data.quote ? `“${data.quote}”` : "";
  const quoteLines = quoteText ? wrapText(ctx, quoteText, textW, 2, 0.5) : [];

  ctx.font = `400 13.5px ${SERIF_FONT}`;
  const whisperLines = data.whisper ? wrapText(ctx, data.whisper, textW, 2, 0.1) : [];

  const headerH = 18;
  const quoteH = quoteLines.length * 27;
  const whisperH = whisperLines.length * 21;
  const innerGap = (quoteLines.length ? 6 : 0) + (whisperLines.length ? 6 : 0);
  const contentH = headerH + innerGap + quoteH + whisperH;
  const boxH = Math.max(122, contentH + padY * 2);

  ctx.font = `400 13px ${SERIF_FONT}`;
  const baseLines = wrapText(ctx, data.baseSummary, 580, 2, 0.2);

  const layout = computeElaborateLayout({
    hasQuestion,
    baseLineCount: baseLines.length,
    boxH,
  });
  const { cardW, cardH, cardX, cardY, titleY, kwY, sumY, bridgeY, bridgeGap, boxY } = layout;

  // 5. Center hero tarot card (356 x 534, strict 2:3) + gallery corner brackets
  drawGalleryCornerMarks(ctx, cardX, cardY, cardW, cardH, theme.accent);

  ctx.save();
  ctx.shadowColor = theme.cardGlow;
  ctx.shadowBlur = 46;
  roundRectPath(ctx, cardX, cardY, cardW, cardH, 12);
  ctx.fillStyle = theme.baseBg;
  ctx.fill();
  ctx.restore();

  ctx.save();
  ctx.shadowColor = "rgba(0, 0, 0, 0.78)";
  ctx.shadowBlur = 44;
  ctx.shadowOffsetY = 24;
  roundRectPath(ctx, cardX, cardY, cardW, cardH, 12);
  ctx.fillStyle = theme.baseBg;
  ctx.fill();
  ctx.restore();

  drawCardArt(ctx, data, cardImg, cardX, cardY, cardW, cardH, 12);

  // Subtle foil sheen across top-left of card
  ctx.save();
  roundRectPath(ctx, cardX, cardY, cardW, cardH, 12);
  ctx.clip();
  const sheen = ctx.createLinearGradient(cardX, cardY, cardX + cardW, cardY + cardH);
  sheen.addColorStop(0, "rgba(255, 250, 232, 0.2)");
  sheen.addColorStop(0.24, "rgba(255, 248, 224, 0.04)");
  sheen.addColorStop(0.46, "rgba(255, 248, 224, 0)");
  sheen.addColorStop(1, "rgba(255, 228, 178, 0.06)");
  ctx.fillStyle = sheen;
  ctx.fillRect(cardX, cardY, cardW, cardH);
  ctx.restore();

  // Crisp gold rim around card
  ctx.save();
  roundRectPath(ctx, cardX, cardY, cardW, cardH, 12);
  ctx.strokeStyle = hexToRgba(theme.accent, 0.7);
  ctx.lineWidth = 1;
  ctx.stroke();
  ctx.restore();

  // 6. Card identity block (centered below card)
  ctx.save();
  ctx.textBaseline = "alphabetic";
  ctx.shadowColor = "rgba(0, 0, 0, 0.75)";
  ctx.shadowBlur = 10;
  ctx.shadowOffsetY = 2;

  const mainTitle = `${data.card.name} · ${data.orientation}`;
  const engTitle = `${data.card.numeral} · ${data.card.english.toUpperCase()}`;
  ctx.font = `600 27px ${SERIF_FONT}`;
  const mainW = measureTrackedText(ctx, mainTitle, 3.6);
  ctx.font = `400 12px ${SANS_FONT}`;
  const engW = measureTrackedText(ctx, engTitle, 1.9);
  const pairGap = 12;
  const startX = (DESIGN_W - (mainW + pairGap + engW)) / 2;

  ctx.font = `600 27px ${SERIF_FONT}`;
  drawTrackedTitleWithGoldDot(ctx, mainTitle, startX, titleY, 3.6, "#fff5e2", theme.accent, "left");

  ctx.font = `400 12px ${SANS_FONT}`;
  ctx.fillStyle = theme.subtext;
  drawTrackedText(ctx, engTitle, startX + mainW + pairGap, titleY, 1.9, "left");

  ctx.font = `400 13px ${SERIF_FONT}`;
  ctx.fillStyle = theme.keyword;
  drawTrackedText(ctx, data.keywords, DESIGN_W / 2, kwY, 1.5, "center");

  ctx.font = `400 13px ${SERIF_FONT}`;
  ctx.fillStyle = "#dce0ea";
  baseLines.forEach((line, i) => {
    drawTrackedText(ctx, line, DESIGN_W / 2, sumY + i * 19, 0.2, "center");
  });
  ctx.restore();

  // 6.5 Celestial bridge connecting card identity and Yuejian's plaque
  drawCelestialBridge(ctx, bridgeY, theme.accent, data.reversed);

  // 7. Yuejian gilded miniature dialogue plaque
  ctx.save();
  ctx.shadowColor = "rgba(0, 0, 0, 0.58)";
  ctx.shadowBlur = 40;
  ctx.shadowOffsetY = 16;
  roundRectPath(ctx, boxX, boxY, boxW, boxH, 10);
  ctx.fillStyle = theme.dialogBg;
  ctx.fill();
  ctx.restore();

  ctx.save();
  roundRectPath(ctx, boxX, boxY, boxW, boxH, 10);
  ctx.strokeStyle = hexToRgba(theme.accent, 0.48);
  ctx.lineWidth = 1;
  ctx.stroke();

  roundRectPath(ctx, boxX + 4, boxY + 4, boxW - 8, boxH - 8, 7);
  ctx.strokeStyle = hexToRgba(theme.accent, 0.22);
  ctx.lineWidth = 0.6;
  ctx.stroke();
  ctx.restore();

  // Corner Art Nouveau filigree scrolls inside plaque
  drawCornerScroll(ctx, boxX + 4, boxY + 4, 1, 1, theme.accent);
  drawCornerScroll(ctx, boxX + boxW - 4, boxY + 4, -1, 1, theme.accent);
  drawCornerScroll(ctx, boxX + 4, boxY + boxH - 4, 1, -1, theme.accent);
  drawCornerScroll(ctx, boxX + boxW - 4, boxY + boxH - 4, -1, -1, theme.accent);

  // Plaque top apex diamond clasp + faint vertical gold filament when bridgeGap >= 30
  ctx.save();
  if (bridgeGap >= 30) {
    ctx.strokeStyle = hexToRgba(theme.accent, 0.28);
    ctx.lineWidth = 0.7;
    ctx.beginPath();
    ctx.moveTo(DESIGN_W / 2, boxY - 4.2);
    ctx.lineTo(DESIGN_W / 2, boxY - 10.2);
    ctx.stroke();
  }
  drawDiamondStar(ctx, DESIGN_W / 2, boxY, 5.4, hexToRgba(theme.baseBg, 0.9));
  drawDiamondStar(ctx, DESIGN_W / 2, boxY, 4.2, hexToRgba(theme.accent, 0.92));
  ctx.restore();

  // Left: Yuejian double-ring portrait medallion
  const avatarCx = boxX + padX + avatarOuter / 2;
  const avatarCy = boxY + boxH / 2;

  ctx.save();
  ctx.shadowColor = theme.cardGlow;
  ctx.shadowBlur = 24;
  ctx.beginPath();
  ctx.arc(avatarCx, avatarCy, avatarOuter / 2, 0, Math.PI * 2);
  ctx.strokeStyle = hexToRgba(theme.accent, 0.74);
  ctx.lineWidth = 1.1;
  ctx.stroke();
  ctx.restore();

  ctx.save();
  ctx.beginPath();
  ctx.arc(avatarCx, avatarCy, 30, 0, Math.PI * 2);
  ctx.clip();
  if (avatarImg) {
    drawCoverImage(ctx, avatarImg, avatarCx - 30, avatarCy - 30, 60, 60);
  } else {
    ctx.fillStyle = "#182442";
    ctx.fillRect(avatarCx - 30, avatarCy - 30, 60, 60);
  }
  ctx.restore();

  ctx.save();
  ctx.beginPath();
  ctx.arc(avatarCx, avatarCy, 30, 0, Math.PI * 2);
  ctx.strokeStyle = hexToRgba(theme.accent, 0.52);
  ctx.lineWidth = 1;
  ctx.stroke();
  ctx.restore();

  // Right: Speaker header + quote + whisper
  const startTextY = boxY + (boxH - contentH) / 2;
  ctx.save();
  ctx.textBaseline = "middle";
  ctx.font = `400 13.5px ${SERIF_FONT}`;
  ctx.fillStyle = theme.accent;
  const speaker = "上玄月 · 月见";
  const speakerW = drawTrackedText(ctx, speaker, textX, startTextY + 9, 2, "left");

  const moonCx = textX + speakerW + 13;
  drawCrescent(ctx, moonCx, startTextY + 9, 8.2, theme.accent);

  const lineStart = moonCx + 14;
  const lineEnd = boxX + boxW - padX;
  if (lineEnd > lineStart) {
    const rule = ctx.createLinearGradient(lineStart, 0, lineEnd, 0);
    rule.addColorStop(0, hexToRgba(theme.accent, 0.48));
    rule.addColorStop(1, hexToRgba(theme.accent, 0));
    ctx.strokeStyle = rule;
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(lineStart, startTextY + 9);
    ctx.lineTo(lineEnd, startTextY + 9);
    ctx.stroke();
  }

  let cursorY = startTextY + headerH + 6;
  if (quoteLines.length) {
    ctx.font = `600 20px ${SERIF_FONT}`;
    ctx.shadowColor = "rgba(0, 0, 0, 0.55)";
    ctx.shadowBlur = 10;
    ctx.shadowOffsetY = 2;
    quoteLines.forEach((line, idx) => {
      const y = cursorY + idx * 27 + 13.5;
      const chars = Array.from(line);
      let x = textX;
      for (let i = 0; i < chars.length; i++) {
        const ch = chars[i];
        const isQuoteMark =
          (idx === 0 && i === 0 && ch === "“") ||
          (idx === quoteLines.length - 1 && i === chars.length - 1 && ch === "”");
        ctx.fillStyle = isQuoteMark ? theme.accent : "#fff6e2";
        ctx.fillText(ch, x, y);
        x += ctx.measureText(ch).width + 0.5;
      }
    });
    cursorY += quoteH + 6;
  }

  if (whisperLines.length) {
    ctx.shadowColor = "transparent";
    ctx.shadowBlur = 0;
    ctx.font = `400 13.5px ${SERIF_FONT}`;
    ctx.fillStyle = "#e1e0dc";
    whisperLines.forEach((line, idx) => {
      drawTrackedText(ctx, line, textX, cursorY + idx * 21 + 10.5, 0.1, "left");
    });
  }
  ctx.restore();
}

const SIMPLE_DOT_STARS: [number, number, number, string, number][] = [
  [84, 112, 1.4, "#fff4d6", 0.72],
  [148, 176, 0.9, "#d9e5ff", 0.55],
  [62, 264, 1.1, "#fff4d6", 0.48],
  [118, 390, 1.2, "#d9e5ff", 0.52],
  [628, 128, 1.5, "#fff4d6", 0.75],
  [576, 204, 0.9, "#d9e5ff", 0.55],
  [654, 308, 1.1, "#fff4d6", 0.52],
  [598, 422, 1.3, "#d9e5ff", 0.46],
  [94, 548, 1.0, "#fff4d6", 0.38],
  [634, 566, 1.0, "#fff4d6", 0.38],
  [164, 98, 1.0, "#ebcf99", 0.6],
  [548, 92, 1.0, "#ebcf99", 0.6],
];

const SIMPLE_SPARKLE_STARS: [number, number, number, string, number][] = [
  [126, 158, 8, "#f2d9a2", 0.5],
  [604, 172, 6, "#f2d9a2", 0.45],
  [96, 482, 6, "#e6ecf8", 0.38],
  [622, 494, 6, "#e6ecf8", 0.38],
];

function drawSimplePoster(
  ctx: CanvasRenderingContext2D,
  data: TarotShareData,
  cardImg: HTMLImageElement | null,
  avatarImg: HTMLImageElement | null,
) {
  const gold = "#ebcf99";
  const hasQuestion = Boolean(data.showQuestion && data.questionLine);

  // Pre-measure reading box so computeSimpleLayout balances all vertical gaps cleanly.
  const boxX = 56;
  const boxW = DESIGN_W - 112; // 608
  const boxPadX = 22;
  const boxPadY = 14;
  const labelW = 32;
  const colGap = 14;
  const contentX = boxX + boxPadX + labelW + colGap;
  const contentW = boxX + boxW - boxPadX - contentX; // 518

  ctx.font = `400 13.5px ${SERIF_FONT}`;
  const baseLines = wrapText(ctx, data.baseSummary, contentW, 2, 0.15);

  const readingText = data.simpleReading || data.quote || data.whisper;
  ctx.font = `400 14.5px ${SERIF_FONT}`;
  const readingLines = readingText ? wrapText(ctx, readingText, contentW, 3, 0.15) : [];

  const row1LineH = 21;
  const row2LineH = 23;
  const row1H = Math.max(row1LineH, baseLines.length * row1LineH);
  const row2H = Math.max(row2LineH, readingLines.length * row2LineH);
  const dividerGap = 10;
  const dividerBlockH = dividerGap + 1 + dividerGap;
  const readingBoxH = boxPadY * 2 + row1H + dividerBlockH + row2H;

  const layout = computeSimpleLayout({ hasQuestion, readingBoxH });
  const { cardW, cardH, cardX, cardY, cardCenterY, identityY, readingBoxY, footerY, footerH } = layout;

  // 1. Deep indigo starry radial gradient background
  ctx.fillStyle = "#070d1e";
  ctx.fillRect(0, 0, DESIGN_W, DESIGN_H);

  ctx.save();
  ctx.translate(DESIGN_W / 2, DESIGN_H * 0.34);
  ctx.scale(DESIGN_W * 0.72, DESIGN_H * 0.5);
  const bgGrad = ctx.createRadialGradient(0, 0, 0, 0, 0, 1);
  bgGrad.addColorStop(0, "#182a54");
  bgGrad.addColorStop(0.56, "#0d1730");
  bgGrad.addColorStop(1, "#070d1e");
  ctx.fillStyle = bgGrad;
  ctx.beginPath();
  ctx.arc(0, 0, 1, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  // 2. Warm gold altar glow centered on the card
  const altarGlow = ctx.createRadialGradient(DESIGN_W / 2, cardCenterY, 0, DESIGN_W / 2, cardCenterY, 270);
  altarGlow.addColorStop(0, "rgba(240, 209, 146, 0.16)");
  altarGlow.addColorStop(0.55, "rgba(107, 131, 199, 0.06)");
  altarGlow.addColorStop(1, "rgba(7, 13, 30, 0)");
  ctx.fillStyle = altarGlow;
  ctx.fillRect(0, 0, DESIGN_W, DESIGN_H);

  // 3. Concentric astrolabe gold rings centered on the card
  const ringCx = DESIGN_W / 2;
  ctx.save();
  ctx.strokeStyle = hexToRgba(gold, 0.1);
  ctx.lineWidth = 0.8;
  ctx.beginPath();
  ctx.arc(ringCx, cardCenterY, 204, 0, Math.PI * 2);
  ctx.stroke();

  ctx.strokeStyle = hexToRgba(gold, 0.16);
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.arc(ringCx, cardCenterY, 246, 0, Math.PI * 2);
  ctx.stroke();

  // 4 cardinal 5px astrolabe ticks on r=246 ring
  ctx.strokeStyle = hexToRgba(gold, 0.34);
  ctx.lineWidth = 0.9;
  for (const angle of [-Math.PI / 2, 0, Math.PI / 2, Math.PI]) {
    const cos = Math.cos(angle);
    const sin = Math.sin(angle);
    ctx.beginPath();
    ctx.moveTo(ringCx + cos * 243.5, cardCenterY + sin * 243.5);
    ctx.lineTo(ringCx + cos * 248.5, cardCenterY + sin * 248.5);
    ctx.stroke();
  }

  // Outer dashed orbit r=264 (isolated save/restore + reset line dash)
  ctx.save();
  ctx.strokeStyle = hexToRgba(gold, 0.09);
  ctx.lineWidth = 0.8;
  ctx.setLineDash([3, 6]);
  ctx.beginPath();
  ctx.arc(ringCx, cardCenterY, 264, 0, Math.PI * 2);
  ctx.stroke();
  ctx.setLineDash([]);
  ctx.restore();

  // Unique arcana star marker on r=264 orbit
  const starAngle = -Math.PI / 2 + (data.card.index / 22) * Math.PI * 2;
  const starX = ringCx + Math.cos(starAngle) * 264;
  const starY = cardCenterY + Math.sin(starAngle) * 264;
  const starHalo = ctx.createRadialGradient(starX, starY, 0, starX, starY, 9);
  starHalo.addColorStop(0, "rgba(245, 217, 152, 0.42)");
  starHalo.addColorStop(1, "rgba(245, 217, 152, 0)");
  ctx.fillStyle = starHalo;
  ctx.beginPath();
  ctx.arc(starX, starY, 9, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = "#fff1cc";
  ctx.beginPath();
  ctx.arc(starX, starY, 2.4, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  // 4. Deterministic starfield (12 dots + 4 four-pointed sparkles)
  ctx.save();
  for (const [sx, sy, sr, color, alpha] of SIMPLE_DOT_STARS) {
    ctx.fillStyle = hexToRgba(color, alpha);
    ctx.beginPath();
    ctx.arc(sx, sy, sr, 0, Math.PI * 2);
    ctx.fill();
  }
  for (const [sx, sy, sr, color, alpha] of SIMPLE_SPARKLE_STARS) {
    drawDiamondStar(ctx, sx, sy, sr, hexToRgba(color, alpha));
  }
  ctx.restore();

  // 5. Double gold frame + 4 corner diamond stars
  ctx.save();
  ctx.strokeStyle = hexToRgba(gold, 0.3);
  ctx.lineWidth = 1;
  ctx.strokeRect(20, 20, 680, 920);
  ctx.strokeStyle = hexToRgba(gold, 0.12);
  ctx.lineWidth = 0.7;
  ctx.strokeRect(26, 26, 668, 908);
  const cornerPts: [number, number][] = [
    [20, 20],
    [700, 20],
    [20, 940],
    [700, 940],
  ];
  for (const [cx, cy] of cornerPts) {
    drawDiamondStar(ctx, cx, cy, 8, hexToRgba(gold, 0.75));
  }
  ctx.restore();

  // 6. Top rule - crescent - rule divider (x = 56..664, y = 47) + optional question
  ctx.save();
  const topY = 47;
  const leftRule = ctx.createLinearGradient(56, topY, DESIGN_W / 2 - 22, topY);
  leftRule.addColorStop(0, "rgba(235, 207, 153, 0)");
  leftRule.addColorStop(1, "rgba(235, 207, 153, 0.55)");
  ctx.strokeStyle = leftRule;
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(56, topY);
  ctx.lineTo(DESIGN_W / 2 - 22, topY);
  ctx.stroke();

  const rightRule = ctx.createLinearGradient(DESIGN_W / 2 + 22, topY, 664, topY);
  rightRule.addColorStop(0, "rgba(235, 207, 153, 0.55)");
  rightRule.addColorStop(1, "rgba(235, 207, 153, 0)");
  ctx.strokeStyle = rightRule;
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(DESIGN_W / 2 + 22, topY);
  ctx.lineTo(664, topY);
  ctx.stroke();

  drawCrescent(ctx, DESIGN_W / 2, topY, 8.2, gold);

  if (hasQuestion) {
    ctx.font = `400 14px ${SERIF_FONT}`;
    ctx.fillStyle = "#e9d0a0";
    ctx.textBaseline = "middle";
    drawTrackedText(ctx, data.questionLine, DESIGN_W / 2, 69, 0.84, "center");
  }
  ctx.restore();

  // 7. Centered hero tarot card (default 304 x 456, radius 10)
  ctx.save();
  ctx.shadowColor = "rgba(235, 207, 153, 0.16)";
  ctx.shadowBlur = 34;
  roundRectPath(ctx, cardX, cardY, cardW, cardH, 10);
  ctx.fillStyle = "#070d1e";
  ctx.fill();
  ctx.restore();

  ctx.save();
  ctx.shadowColor = "rgba(0, 0, 0, 0.62)";
  ctx.shadowBlur = 44;
  ctx.shadowOffsetY = 20;
  roundRectPath(ctx, cardX, cardY, cardW, cardH, 10);
  ctx.fillStyle = "#070d1e";
  ctx.fill();
  ctx.restore();

  drawCardArt(ctx, data, cardImg, cardX, cardY, cardW, cardH, 10);

  ctx.save();
  roundRectPath(ctx, cardX, cardY, cardW, cardH, 10);
  ctx.strokeStyle = "rgba(235, 207, 153, 0.42)";
  ctx.lineWidth = 1;
  ctx.stroke();
  ctx.restore();

  // 8. Title stack (centered inside identityY..identityY+74)
  ctx.save();
  ctx.textBaseline = "alphabetic";
  const mainTitle = `${data.card.name} · ${data.orientation}`;
  ctx.font = `600 29px ${SERIF_FONT}`;
  drawTrackedTitleWithGoldDot(ctx, mainTitle, DESIGN_W / 2, identityY + 28, 4.06, "#fff2d6", gold, "center");

  const engTitle = `${data.card.numeral} · ${data.card.english.toUpperCase()}`;
  ctx.font = `400 12.5px ${SANS_FONT}`;
  ctx.fillStyle = "#d4b886";
  drawTrackedText(ctx, engTitle, DESIGN_W / 2, identityY + 50, 2.25, "center");

  ctx.font = `400 13.5px ${SERIF_FONT}`;
  ctx.fillStyle = gold;
  drawTrackedText(ctx, data.keywords, DESIGN_W / 2, identityY + 71, 1.62, "center");
  ctx.restore();

  // 9. Reading box (x = 56, w = 608) with top & bottom gold rules and midpoint diamond clasps
  ctx.save();
  ctx.fillStyle = "rgba(6, 12, 26, 0.56)";
  ctx.fillRect(boxX, readingBoxY, boxW, readingBoxH);

  ctx.strokeStyle = "rgba(235, 207, 153, 0.28)";
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(boxX, readingBoxY);
  ctx.lineTo(boxX + boxW, readingBoxY);
  ctx.moveTo(boxX, readingBoxY + readingBoxH);
  ctx.lineTo(boxX + boxW, readingBoxY + readingBoxH);
  ctx.stroke();

  drawDiamondStar(ctx, DESIGN_W / 2, readingBoxY, 3.5, hexToRgba(gold, 0.85));
  drawDiamondStar(ctx, DESIGN_W / 2, readingBoxY + readingBoxH, 3.5, hexToRgba(gold, 0.85));

  ctx.textBaseline = "middle";

  // Row 1: 牌义
  const row1Top = readingBoxY + boxPadY;
  ctx.font = `400 12px ${SANS_FONT}`;
  ctx.fillStyle = "#d4b886";
  drawTrackedText(ctx, "牌义", boxX + boxPadX, row1Top + row1LineH / 2, 1.2, "left");

  ctx.font = `400 13.5px ${SERIF_FONT}`;
  ctx.fillStyle = "#dcd5c9";
  baseLines.forEach((line, idx) => {
    drawTrackedText(ctx, line, contentX, row1Top + idx * row1LineH + row1LineH / 2, 0.15, "left");
  });

  // Middle hairline divider
  const midLineY = row1Top + row1H + dividerGap + 0.5;
  ctx.strokeStyle = "rgba(235, 207, 153, 0.14)";
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(boxX + boxPadX, midLineY);
  ctx.lineTo(boxX + boxW - boxPadX, midLineY);
  ctx.stroke();

  // Row 2: 月见
  const row2Top = row1Top + row1H + dividerBlockH;
  ctx.font = `400 12px ${SANS_FONT}`;
  ctx.fillStyle = gold;
  drawTrackedText(ctx, "月见", boxX + boxPadX, row2Top + row2LineH / 2, 1.2, "left");

  ctx.font = `400 14.5px ${SERIF_FONT}`;
  ctx.fillStyle = "#fff3de";
  readingLines.forEach((line, idx) => {
    drawTrackedText(ctx, line, contentX, row2Top + idx * row2LineH + row2LineH / 2, 0.15, "left");
  });
  ctx.restore();

  // 10. Footer: 38x38 circular avatar + 12px gap + 上玄月 · 月见
  ctx.save();
  const avatarSize = 38;
  const brandText = "上玄月 · 月见";
  ctx.font = `400 14px ${SERIF_FONT}`;
  const brandW = measureTrackedText(ctx, brandText, 2.24);
  const footGap = 12;
  const footStartX = (DESIGN_W - (avatarSize + footGap + brandW)) / 2;
  const avatarCx = footStartX + avatarSize / 2;
  const avatarCy = footerY + footerH / 2;

  ctx.save();
  ctx.shadowColor = "rgba(0, 0, 0, 0.45)";
  ctx.shadowBlur = 10;
  ctx.shadowOffsetY = 2;
  ctx.beginPath();
  ctx.arc(avatarCx, avatarCy, avatarSize / 2, 0, Math.PI * 2);
  ctx.fillStyle = "#182442";
  ctx.fill();
  ctx.restore();

  ctx.save();
  ctx.beginPath();
  ctx.arc(avatarCx, avatarCy, avatarSize / 2 - 0.75, 0, Math.PI * 2);
  ctx.clip();
  if (avatarImg) {
    drawCoverImage(ctx, avatarImg, avatarCx - avatarSize / 2, avatarCy - avatarSize / 2, avatarSize, avatarSize);
  } else {
    ctx.fillStyle = "#182442";
    ctx.fillRect(avatarCx - avatarSize / 2, avatarCy - avatarSize / 2, avatarSize, avatarSize);
  }
  ctx.restore();

  ctx.beginPath();
  ctx.arc(avatarCx, avatarCy, avatarSize / 2, 0, Math.PI * 2);
  ctx.strokeStyle = "#e6c68a";
  ctx.lineWidth = 1.5;
  ctx.stroke();

  ctx.fillStyle = "#f3dfb8";
  ctx.textBaseline = "middle";
  drawTrackedText(ctx, brandText, footStartX + avatarSize + footGap, avatarCy, 2.24, "left");
  ctx.restore();
}

export async function renderTarotShareBlob(
  visit: Visit,
  options: { showQuestion: boolean; style?: TarotShareStyle },
): Promise<Blob> {
  const style: TarotShareStyle = options.style ?? "elaborate";
  const data = buildTarotShareData(visit, options.showQuestion);
  if (!data) throw new Error("仅支持为月见塔罗结果生成分享图片。");

  const [bgImg, cardImg, avatarImg] = await Promise.all([
    style === "elaborate" ? loadImage(data.theme.bgSrc) : Promise.resolve(null),
    loadImage(data.artwork.src),
    loadImage(data.avatarSrc),
    ensureFonts(),
  ]);

  const canvas = document.createElement("canvas");
  canvas.width = Math.round(DESIGN_W * EXPORT_SCALE);
  canvas.height = Math.round(DESIGN_H * EXPORT_SCALE);
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("当前浏览器暂不支持生成分享图片。");
  ctx.scale(EXPORT_SCALE, EXPORT_SCALE);

  if (style === "simple") {
    drawSimplePoster(ctx, data, cardImg, avatarImg);
  } else {
    drawElaboratePoster(ctx, data, bgImg, cardImg, avatarImg);
  }

  return new Promise<Blob>((resolve, reject) => {
    canvas.toBlob(
      (blob) => (blob ? resolve(blob) : reject(new Error("生成分享图片失败，请重试。"))),
      "image/png",
    );
  });
}
