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

/** 原创矢量器物，纸色与墨色对齐水彩猫，不是手绘。 */
export function LotTube({ shaking = false, className }: { shaking?: boolean; className?: string }) {
  return (
    <svg className={className} data-shaking={shaking} width="128" height="168" viewBox="0 0 128 168" aria-hidden="true">
      <ellipse cx="64" cy="150" rx="36" ry="7" fill="#e4d5bf" />
      <path d="M70 28c2 16 1 28-2 36M58 34c1 14 2 24 0 32M82 32c1 12 0 22-2 30" stroke="#b08960" strokeWidth="3.2" strokeLinecap="round" />
      <path d="M46 62c2-16 14-26 18-26s16 10 18 26" fill="none" stroke="#8d6a3a" strokeWidth="1.2" />
      <path d="M38 70c-6 8-8 28-4 52 3 18 12 30 30 32 20 2 32-10 36-28 5-22 2-44-6-56-6-8-16-12-28-12s-22 4-28 12z" fill="#8d5a3c" stroke="#5c4636" strokeWidth="1.5" />
      <path d="M48 92c8 4 24 6 36 2" fill="none" stroke="#c4a15a" strokeWidth="1.4" strokeLinecap="round" />
      <path d="M50 118c10 6 22 6 34 0" fill="none" stroke="#c4a15a" strokeWidth="1.2" strokeLinecap="round" opacity="0.85" />
      <ellipse cx="64" cy="72" rx="22" ry="7" fill="#6e4632" />
      <ellipse cx="64" cy="70" rx="16" ry="4" fill="#3e2a22" />
    </svg>
  );
}

export function RitualCoin({ face }: { face: "blank" | "head" | "tail" }) {
  const brass = face === "tail" ? "#a8844e" : "#d4b06a";
  const paper = face === "tail" ? "#ead7b8" : "#f6f0e4";
  const label = face === "head" ? "字" : face === "tail" ? "背" : "";
  return (
    <svg width="52" height="52" viewBox="0 0 64 64" aria-hidden="true">
      <circle cx="32" cy="32" r="29" fill={brass} stroke="#5c4636" strokeWidth="1.4" />
      <circle cx="32" cy="32" r="22" fill={paper} stroke="#8d6a3e" strokeWidth="1" />
      {label ? <text x="32" y="37" textAnchor="middle" fontSize="14" fill="#5c4636">{label}</text> : null}
    </svg>
  );
}

export function CardMotif() {
  return (
    <svg width="88" height="120" viewBox="0 0 88 120" aria-hidden="true">
      <path d="M44 28c8 8 14 14 14 24a14 14 0 0 1-28 0c0-10 6-16 14-24z" fill="none" stroke="#c4a15a" strokeWidth="1.6" />
      <path d="M30 54h28" stroke="#c4a15a" strokeWidth="1" opacity="0.7" />
      <path d="M44 18l1.2 3.2H48l-2.6 1.8.9 3-3.3-2-3.3 2 .9-3L38 21.2h2.8z" fill="#c4a15a" />
    </svg>
  );
}
