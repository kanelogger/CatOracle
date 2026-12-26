"use client";

import { useEffect, useRef, useState } from "react";
import type { TarotCard } from "@/lib/ritual/tarot";
import { TAROT_ARTWORK } from "@/lib/ritual/artwork";
import art from "./ritual-art.module.css";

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
export const CARD_BACK_SRC = "/art/ritual-v1/card-back.webp";

export function TarotArtwork({ card, reversed = false, eager = false }: { eager?: boolean; card: Pick<TarotCard, "index" | "name" | "numeral">; reversed?: boolean }) {
  const artwork = TAROT_ARTWORK[card.index] ?? TAROT_ARTWORK[0];
  const numberRef = useRef<HTMLSpanElement>(null);
  const titleRef = useRef<HTMLSpanElement>(null);
  const [failedSource, setFailedSource] = useState<string | null>(null);
  useEffect(() => {
    let cancelled = false;
    void document.fonts.load('500 100px "Tarot Card Song"').then(() => {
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
      {failedSource === artwork.src ? <div className={art.unavailable}>卡面暂未载入</div> : <img src={artwork.src} width={1024} height={1536} alt="" decoding="async" fetchPriority={eager ? "high" : "auto"} onError={() => setFailedSource(artwork.src)} />}
      <span className={`${art.label} ${art.number}`} style={{ top: `${artwork.numberY / 1536 * 100}%` }}><span ref={numberRef} className={art.ink}>{card.numeral}</span></span>
      <span className={`${art.label} ${art.title}`} style={{ top: `${artwork.titleY / 1536 * 100}%` }}><span ref={titleRef} className={art.ink}>{card.name}</span></span>
    </div>
  );
}
