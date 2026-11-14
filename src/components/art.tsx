"use client";

import { useEffect, useRef, useState, type CSSProperties } from "react";
import type { CoinFace } from "./ritual-objects";
import type { TarotCard } from "@/lib/ritual/tarot";
import { TAROT_ARTWORK } from "@/lib/ritual/artwork";
import art from "./ritual-art.module.css";

/** 为 CatOracle 生成的原创示例插画。模型生成，不是人类手绘。 */
export const ORACLE_PORTRAIT_SRC = "/art/cat-daoist-oracle.jpg";
export const ORACLE_PORTRAIT_NOTE = "为 CatOracle 生成的原创示例插画。模型生成，不是手绘。";

export function OraclePortrait({ className }: { className?: string }) {
  return (
    <figure className={className}>
      <img
        src={ORACLE_PORTRAIT_SRC}
        alt="蓝袍猫道士完整坐姿，手持签筒，身旁有铜钱与竹签。原创示例插画。"
        width={864}
        height={1152}
      />
    </figure>
  );
}

export function CatDaoist({ size = 220, className }: { size?: number; className?: string }) {
  return (
    <svg className={className} width={size} height={size} viewBox="0 0 200 200" role="img" aria-label="穿道袍、戴道冠的猫道士剪影">
      <defs>
        <linearGradient id="robe" x1="0" x2="0" y1="0" y2="1">
          <stop offset="0" stopColor="#24306a" />
          <stop offset="1" stopColor="#141b44" />
        </linearGradient>
      </defs>
      <path d="M52 196c4-46 20-70 48-70s44 24 48 70Z" fill="url(#robe)" stroke="#e8c27a" strokeWidth="2" />
      <path d="M100 128v68M78 140l22 18 22-18" fill="none" stroke="#e8c27a" strokeWidth="2" />
      <circle cx="100" cy="176" r="9" fill="none" stroke="#e8c27a" strokeWidth="1.6" />
      <path d="M100 167a4.5 4.5 0 0 1 0 9 4.5 4.5 0 0 0 0 9" fill="none" stroke="#e8c27a" strokeWidth="1.6" />
      <path d="M62 92V52l20 16h36l20-16v40c0 26-16 40-38 40s-38-14-38-40Z" fill="#ece6d6" stroke="#e8c27a" strokeWidth="2" />
      <path d="M68 60l10 10M132 60l-10 10" stroke="#f0a8a0" strokeWidth="5" strokeLinecap="round" />
      <path d="M80 92q6-7 12 0M108 92q6-7 12 0" fill="none" stroke="#2b1d10" strokeWidth="3" strokeLinecap="round" />
      <path d="M96 104l4 3 4-3" fill="none" stroke="#2b1d10" strokeWidth="2.5" strokeLinecap="round" />
      <path d="M58 100l-18-4M58 108l-18 2M142 100l18-4M142 108l18 2" stroke="#e8c27a" strokeWidth="1.4" strokeLinecap="round" />
      <path d="M84 50h32l-4-16H88Z" fill="#c8432f" stroke="#e8c27a" strokeWidth="2" />
      <path d="M78 52h44" stroke="#e8c27a" strokeWidth="3" strokeLinecap="round" />
      <path d="M150 150l22-40" stroke="#b8955a" strokeWidth="3" strokeLinecap="round" />
      <path d="M168 104c6 4 8 10 4 14M174 112c6 2 8 8 4 12" fill="none" stroke="#ece6d6" strokeWidth="2" strokeLinecap="round" />
    </svg>
  );
}

const TRIGRAM_RING = [
  [1, 1, 1], [1, 1, 0], [1, 0, 1], [1, 0, 0],
  [0, 0, 0], [0, 0, 1], [0, 1, 0], [0, 1, 1],
];

export function BaguaRing({ size = 360, className }: { size?: number; className?: string }) {
  return (
    <svg className={className} width={size} height={size} viewBox="-100 -100 200 200" aria-hidden="true">
      <circle r="96" fill="none" stroke="#e8c27a" strokeOpacity=".35" strokeWidth=".8" />
      <circle r="70" fill="none" stroke="#e8c27a" strokeOpacity=".25" strokeWidth=".8" strokeDasharray="2 3" />
      {TRIGRAM_RING.map((lines, index) => (
        <g key={index} transform={`rotate(${index * 45}) translate(0 -83)`}>
          {lines.map((yang, line) =>
            yang ? (
              <rect key={line} x="-11" y={-5 + line * 4.4} width="22" height="2.4" fill="#e8c27a" fillOpacity=".55" />
            ) : (
              <g key={line} fill="#e8c27a" fillOpacity=".55">
                <rect x="-11" y={-5 + line * 4.4} width="9" height="2.4" />
                <rect x="2" y={-5 + line * 4.4} width="9" height="2.4" />
              </g>
            ),
          )}
        </g>
      ))}
      <path d="M0-30a30 30 0 0 1 0 60 15 15 0 0 1 0-30 15 15 0 0 0 0-30Z" fill="#e8c27a" fillOpacity=".4" />
      <circle r="30" fill="none" stroke="#e8c27a" strokeOpacity=".45" />
    </svg>
  );
}

/** Generated material library; exact prompts and provenance remain beside the masters. */
export const LOT_TUBE_SRC = "/art/ritual-v1/lot-tube-body.webp";
export const COIN_SRC = "/art/ritual-v1/coin-head.webp";
export const COIN_SHADOW_SRC = "/art/ritual-v1/coin-shadow.svg";
export const CARD_BACK_SRC = "/art/ritual-v1/card-back.webp";
const STICK_SRC = "/art/ritual-v1/lot-stick.webp";
const STICK_HEIGHTS = [1, 6, -2, 8, -5, 2, -4, 5, -1, 7, 3, 10];

export function LotTube({ shaking = false, className }: { shaking?: boolean; className?: string }) {
  return (
    <span className={`${art.tube} ${className ?? ""}`} data-shaking={shaking} aria-hidden="true">
      <img className={art.tubeShadow} src="/art/ritual-v1/tube-shadow.svg" alt="" />
      <img className={art.tubeBody} src={LOT_TUBE_SRC} width={1024} height={1536} alt="" />
      {STICK_HEIGHTS.map((top, index) => (
        <span key={index} className={`${art.rod} ${index === 6 ? art.chosen : ""}`} style={{ "--rod-index": index, "--rod-top": `${top}%`, "--rod-left": `${6 + index * 3.05}%`, "--rod-angle": `${(index - 5.5) * 3.2}deg` } as CSSProperties}>
          <img src={STICK_SRC} width={1024} height={1536} alt="" />
        </span>
      ))}
      <img className={art.tubeFront} src="/art/ritual-v1/lot-tube-front.webp" width={1024} height={1536} alt="" />
    </span>
  );
}

export function RitualCoin({ face, incoming = null, index = 0, flipping = false }: { face: CoinFace; incoming?: CoinFace | null; index?: number; flipping?: boolean }) {
  const source = (value: CoinFace | null) => value === "head" ? COIN_SRC : "/art/ritual-v1/coin-tail.webp";
  return (
    <span className={art.coin} data-flipping={flipping} style={{ "--coin-delay": `${index * 65}ms`, "--coin-drift": `${[-18, 8, 20][index % 3]}px` } as CSSProperties} aria-hidden="true">
      <img className={art.coinShadow} src={COIN_SHADOW_SRC} alt="" />
      <span className={art.coinFlight}>
        <span className={art.coinDisc}>
          <img className={art.outgoing} src={source(face)} alt="" />
          <img className={art.incoming} src={source(incoming ?? face)} alt="" />
        </span>
        <img className={art.coinEdge} src="/art/ritual-v1/coin-edge.webp" alt="" />
      </span>
    </span>
  );
}

export function CardMotif() {
  return <img src={CARD_BACK_SRC} alt="" width={1024} height={1536} />;
}

export function LotResult({ number }: { number: number }) {
  return <span className={art.lotResult} aria-label={`第 ${number} 签`}><img src={STICK_SRC} alt="" /><span>第{number}签</span></span>;
}

export function TarotArtwork({ card, reversed = false }: { card: Pick<TarotCard, "index" | "name" | "numeral">; reversed?: boolean }) {
  const artwork = TAROT_ARTWORK[card.index] ?? TAROT_ARTWORK[0];
  const numberRef = useRef<HTMLSpanElement>(null);
  const titleRef = useRef<HTMLSpanElement>(null);
  const [failedSource, setFailedSource] = useState<string | null>(null);
  useEffect(() => {
    let cancelled = false;
    void document.fonts.load('500 100px "CatOracle Song"').then(() => {
      if (cancelled) return;
      const context = document.createElement("canvas").getContext("2d");
      if (!context) return;
      for (const ink of [numberRef.current, titleRef.current]) {
        if (!ink) continue;
        const style = getComputedStyle(ink);
        context.font = `${style.fontStyle} ${style.fontWeight} 100px ${style.fontFamily}`;
        const metrics = context.measureText(ink.textContent ?? "");
        const x = (metrics.width + metrics.actualBoundingBoxLeft - metrics.actualBoundingBoxRight) / 200;
        const y = (metrics.actualBoundingBoxAscent - metrics.actualBoundingBoxDescent - metrics.fontBoundingBoxAscent + metrics.fontBoundingBoxDescent) / 200;
        if (Number.isFinite(x) && Number.isFinite(y)) {
          ink.style.setProperty("--ink-x", `${x}em`);
          ink.style.setProperty("--ink-y", `${y}em`);
        }
      }
    }).catch(() => { /* Serif fallback keeps the labels readable if a font cannot load. */ });
    return () => { cancelled = true; };
  }, [card.name, card.numeral]);
  return (
    <div className={art.card} data-reversed={reversed} data-tarot-index={card.index} role="img" aria-label={`${card.name} · ${reversed ? "逆位" : "正位"}`}>
      {failedSource === artwork.src ? <div className={art.unavailable}>卡面暂未载入</div> : <img src={artwork.src} width={1024} height={1536} alt="" decoding="async" onError={() => setFailedSource(artwork.src)} />}
      <span className={`${art.label} ${art.number}`} style={{ top: `${artwork.numberY / 1536 * 100}%` }}><span ref={numberRef} className={art.ink}>{card.numeral}</span></span>
      <span className={`${art.label} ${art.title}`} style={{ top: `${artwork.titleY / 1536 * 100}%` }}><span ref={titleRef} className={art.ink}>{card.name}</span></span>
    </div>
  );
}
