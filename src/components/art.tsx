import type { CoinFace } from "./ritual-objects";
import { cardMotifInner, cardShadowInner, coinDiscInner, coinShadowInner, lotTubeInner } from "./ritual-objects";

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

/** 原创矢量器物。分层透明色、断开的边和纸色空隙，不是手绘，也不是滤镜。 */
export function LotTube({ shaking = false, className }: { shaking?: boolean; className?: string }) {
  return (
    <svg
      className={className}
      data-shaking={shaking}
      width="128"
      height="168"
      viewBox="0 0 128 168"
      aria-hidden="true"
      dangerouslySetInnerHTML={{ __html: lotTubeInner() }}
    />
  );
}

export function RitualCoin({ face, incoming = null, index = 0 }: { face: CoinFace; incoming?: CoinFace | null; index?: number }) {
  return (
    <>
      <svg className="coin-shadow" viewBox="0 0 52 16" width="52" height="14" aria-hidden="true" dangerouslySetInnerHTML={{ __html: coinShadowInner() }} />
      <svg
        className="coin-disc"
        width="52"
        height="52"
        viewBox="0 0 64 64"
        aria-hidden="true"
        dangerouslySetInnerHTML={{ __html: coinDiscInner(index, face, incoming) }}
      />
    </>
  );
}

export function CardMotif() {
  return (
    <svg
      viewBox="0 0 120 190"
      width="100%"
      height="100%"
      preserveAspectRatio="xMidYMid meet"
      aria-hidden="true"
      dangerouslySetInnerHTML={{ __html: cardMotifInner() }}
    />
  );
}
