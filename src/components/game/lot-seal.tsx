"use client";

import { useLayoutEffect, useRef } from "react";
import type { LotLevel } from "@/lib/ritual/lots";
import { drawLotSeal } from "./seal-imprint.js";
import s from "./lot-seal.module.css";

// Reuse the same red impression in the reading, details and archive.
const impressions = new Map<LotLevel, string>();

function EngravedSeal({ level }: { level: LotLevel }) {
  const mark = useRef<HTMLSpanElement>(null);
  useLayoutEffect(() => {
    let url = impressions.get(level);
    if (!url) {
      const canvas = document.createElement("canvas");
      if (!drawLotSeal(canvas, level)) return;
      url = canvas.toDataURL();
      impressions.set(level, url);
    }
    mark.current!.style.backgroundImage = `url("${url}")`;
  }, [level]);
  return <span ref={mark} role="img" aria-label={level + "签"} data-seal="zhuwen" className={s.seal} />;
}

export function LotSeal({ level, grade }: { level: LotLevel; grade: string }) {
  if (grade === level) return <EngravedSeal level={level} />;
  return (
    <svg role="img" aria-label={grade + "签"} data-seal="zhuwen" className={s.seal} viewBox="0 0 256 208">
      <rect x="8" y="8" width="240" height="192" rx="18" fill="none" stroke="#a02718" strokeWidth="12" />
      <text aria-hidden="true" x="128" y="144" textAnchor="middle" fill="#a02718" fontFamily="var(--font-slip)" fontWeight="bold" fontSize="107">
        {grade}
      </text>
    </svg>
  );
}
