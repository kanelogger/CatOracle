/** 签筒、铜钱、牌背的共用矢量。
 * 颜色和边缘取自 public/art/cat-daoist-oracle.jpg 的观察，不是临摹，也不是手绘：
 * 外缘用很淡的一笔晕开，中间叠更深的色，肩部和方孔留出纸色；
 * 接触阴影是暖褐色的软边污渍。不用噪点或模糊滤镜。
 */

export type CoinFace = "blank" | "head" | "tail";

export const RITUAL_MS = {
  reduced: 50,
  tube: 900,
  coin: 840,
  card: 960,
  settle: 820,
  autoCoin: 160,
  autoStep: 380,
} as const;

export function ritualStepMs(step: number, reduced: boolean): number {
  if (reduced) return RITUAL_MS.reduced;
  if (step === 0) return RITUAL_MS.tube;
  if (step === 1) return RITUAL_MS.coin;
  return RITUAL_MS.card;
}

export function facesForToss(value: number): [CoinFace, CoinFace, CoinFace] {
  const heads = value - 6;
  return [0, 1, 2].map((index) => (index < heads ? "head" : "tail")) as [CoinFace, CoinFace, CoinFace];
}

export function lotTubeInner(): string {
  return `
    <g class="tube-shadow">
      <ellipse cx="66" cy="156" rx="28" ry="5" fill="#6a5344" opacity="0.1"/>
      <ellipse cx="52" cy="156" rx="4" ry="1.6" fill="#6a5344" opacity="0.16"/>
      <ellipse cx="64" cy="158" rx="3" ry="1.3" fill="#5a5046" opacity="0.18"/>
      <ellipse cx="76" cy="155" rx="5" ry="1.8" fill="#6a5344" opacity="0.14"/>
      <ellipse cx="88" cy="157" rx="3.2" ry="1.4" fill="#7a6a58" opacity="0.12"/>
      <ellipse cx="58" cy="154" rx="2" ry="1" fill="#6a5344" opacity="0.12"/>
      <ellipse cx="80" cy="159" rx="2.4" ry="1" fill="#5a4a3c" opacity="0.14"/>
    </g>
    <g class="tube-body">
      <path d="M64 90c6-2 12 2 12 8 6 6 10 14 8 24 1 8-4 16-12 18-10 3-18 0-24-8-6-8-6-18-2-26 2-6 4-12 10-14 2-3 4-4 8-2z" fill="#6b3e28" opacity="0.72"/>
      <path d="M48 112c2 14 10 26 24 28 4-8 2-16-2-22-6-4-14-4-18-2-4 4-6 0-4-4z" fill="#3e2a22" opacity="0.28"/>
      <path d="M78 100c8 4 12 14 8 24-2 6-8 8-12 4-2-8 0-16 2-22 1-4 1-6 2-6z" fill="#3e4c56" opacity="0.22"/>
      <path d="M52 96c10-8 22-6 28 2 2 6-4 8-10 6-8-2-16-2-18-4-2-2-2-4 0-4z" fill="#f4ecd9" opacity="0.55"/>
      <path d="M70 108c8 2 10 8 6 12" fill="none" stroke="#f4ecd9" stroke-width="2.2" stroke-linecap="round" opacity="0.45"/>
      <path d="M46 124c4 2 8 1 10-2" fill="none" stroke="#f4ecd9" stroke-width="1.4" stroke-linecap="round" opacity="0.35"/>
      <ellipse cx="58" cy="118" rx="5" ry="2.2" fill="#2c211c" opacity="0.14"/>
      <ellipse cx="84" cy="126" rx="4" ry="2" fill="#2c211c" opacity="0.12"/>
      <ellipse cx="68" cy="136" rx="6" ry="2" fill="#5c3828" opacity="0.16"/>
      <g fill="none" stroke-linecap="round">
        <path d="M44 118c8-6 10-2 16 2 6 4 8 2 14-2" stroke="#5c4630" stroke-width="1.3" opacity="0.45"/>
        <path d="M46 116c8-6 10-2 16 2 6 4 8 2 12-1" stroke="#c4a15a" stroke-width="1.15" opacity="0.9"/>
        <path d="M50 128c6 4 4 8-2 10 8 1 14-4 12-8" stroke="#5c4630" stroke-width="1.15" opacity="0.35"/>
        <path d="M52 126c6 4 4 8-2 10 8 1 12-3 10-7" stroke="#c4a15a" stroke-width="1.05" opacity="0.85"/>
        <path d="M74 122c6-5 12-2 14 3-4 5-10 4-12 0" stroke="#c4a15a" stroke-width="1" opacity="0.8"/>
      </g>
      <path d="M46 108c1 16 6 28 16 34" fill="none" stroke="#3a2a22" stroke-width="0.9" stroke-linecap="round" opacity="0.35"/>
      <path d="M98 104c2 14-2 26-12 34" fill="none" stroke="#3a2a22" stroke-width="0.8" stroke-linecap="round" opacity="0.28"/>
      <path d="M50 86c6-6 22-7 32 0" fill="none" stroke="#3a2a22" stroke-width="1.15" stroke-linecap="round" opacity="0.45"/>
      <path d="M54 83c6-3 16-3 22 1" fill="none" stroke="#f4ecd9" stroke-width="1.3" stroke-linecap="round" opacity="0.85"/>
      <ellipse cx="66" cy="84" rx="12" ry="4.2" fill="#2a211c" opacity="0.38"/>
      <ellipse cx="65" cy="83" rx="7" ry="2.2" fill="#1a1612" opacity="0.28"/>
      <g fill="none" stroke-linecap="round">
        <path d="M54 82c-1-18-3-36-5-52" stroke="#e6d3b4" stroke-width="3.4" opacity="0.72"/>
        <path d="M55.2 80c-0.8-16-2-32-3.4-46" stroke="#7a5a38" stroke-width="1.1" opacity="0.85"/>
        <path d="M51 48h4.5M52 62h4" stroke="#8a6844" stroke-width="0.8" opacity="0.7"/>
        <path d="M63 80c1-20 1-42 0-60" stroke="#f0e2c8" stroke-width="3.2" opacity="0.7"/>
        <path d="M64 78c0.6-18 0.6-36 0-50" stroke="#6e5236" stroke-width="1.15" opacity="0.8"/>
        <path d="M61.5 40h4.5M62 56h4" stroke="#8a6844" stroke-width="0.8" opacity="0.65"/>
        <path d="M73 82c2-18 4-36 6-50" stroke="#e6d3b4" stroke-width="3.3" opacity="0.68"/>
        <path d="M74 80c1.4-16 2.6-30 4-42" stroke="#7a5a38" stroke-width="1.1" opacity="0.82"/>
        <path d="M75 46h4.5M77 62h4" stroke="#8a6844" stroke-width="0.8" opacity="0.7"/>
        <path d="M83 84c2-14 4-28 3-40" stroke="#f0e2c8" stroke-width="2.8" opacity="0.62"/>
        <path d="M84 82c1.4-12 2.2-22 1.6-32" stroke="#7a5a38" stroke-width="1" opacity="0.75"/>
        <path d="M83 58h6" stroke="#8a6844" stroke-width="0.75" opacity="0.65"/>
        <path d="M91 88c1-10 2-20 1-28" stroke="#e6d3b4" stroke-width="2.4" opacity="0.55"/>
        <path d="M91.6 86c0.6-8 1-16 0.6-22" stroke="#7a5a38" stroke-width="0.9" opacity="0.7"/>
      </g>
    </g>`;
}

function coinMark(face: CoinFace): string {
  if (face === "blank") return "";
  const label = face === "head" ? "字" : "背";
  const tone = face === "head"
    ? `<path d="M18 18c8-5 18-4 26 2" fill="none" stroke="#f4ecd9" stroke-width="1.6" stroke-linecap="round"/>`
    : `<path d="M40 16c8 2 12 8 8 14-6-1-10-6-8-12z" fill="#3e4c56" opacity="0.5"/>`;
  return `${tone}<text x="32" y="31" text-anchor="middle" font-size="16" fill="#2c241c">${label}</text>`;
}

export function coinShadowInner(): string {
  return `
    <ellipse cx="26" cy="8" rx="14" ry="3.2" fill="#6a5344" opacity="0.1"/>
    <ellipse cx="16" cy="9" rx="3.2" ry="1.3" fill="#6a5344" opacity="0.2"/>
    <ellipse cx="26" cy="7" rx="2.2" ry="1.1" fill="#5a5046" opacity="0.18"/>
    <ellipse cx="34" cy="10" rx="3.4" ry="1.2" fill="#6a5344" opacity="0.16"/>
    <ellipse cx="22" cy="11" rx="1.6" ry="0.9" fill="#5a4a3c" opacity="0.16"/>`;
}

export function coinDiscInner(index: number, outgoing: CoinFace, incoming: CoinFace | null): string {
  const hole = `coin-hole-${index}`;
  return `
    <defs>
      <mask id="${hole}">
        <rect width="64" height="64" fill="white"/>
        <rect x="27.5" y="36" width="9" height="9" fill="black"/>
      </mask>
    </defs>
    <g mask="url(#${hole})">
      <circle cx="32" cy="30" r="22" fill="#d7b56a" opacity="0.28"/>
      <circle cx="32" cy="30" r="19" fill="#a67c3a" opacity="0.72"/>
      <path d="M20 22c8-8 20-8 26-2-6 2-14 2-20 6-4 2-6 0-6-4z" fill="#f4ecd9" opacity="0.42"/>
      <path d="M34 24c10 6 12 16 6 22-6-2-8-10-6-16 0-3 0-5 0-6z" fill="#5c6a58" opacity="0.28"/>
      <path d="M18 34c6 8 16 10 24 4-8 2-16-2-18-6-1-2-4-1-6 2z" fill="#4a3424" opacity="0.28"/>
      <ellipse cx="24" cy="26" rx="4" ry="1.6" fill="#f4ecd9" opacity="0.55" transform="rotate(-28 24 26)"/>
      <ellipse cx="40" cy="34" rx="3.4" ry="1.5" fill="#3a2a22" opacity="0.22"/>
      <circle cx="32" cy="30" r="13" fill="none" stroke="#5c4630" stroke-width="0.8" opacity="0.45"/>
    </g>
    <path d="M13 24a19 19 0 0 1 34-8" fill="none" stroke="#3a2a22" stroke-width="1.6" stroke-linecap="round" opacity="0.7"/>
    <path d="M50 32a18 18 0 0 1-26 14" fill="none" stroke="#3a2a22" stroke-width="1.15" stroke-linecap="round" opacity="0.45"/>
    <path d="M16 30c3-9 10-13 18-11" fill="none" stroke="#f4ecd9" stroke-width="1.2" stroke-linecap="round" opacity="0.9"/>
    <rect x="27.5" y="36" width="9" height="9" fill="none" stroke="#3a2a22" stroke-width="0.8" opacity="0.55"/>
    <g class="coin-mark coin-mark-out">${coinMark(outgoing)}</g>
    ${incoming ? `<g class="coin-mark coin-mark-in">${coinMark(incoming)}</g>` : ""}`;
}

export function ritualCoinSlot(index: number, outgoing: CoinFace, incoming: CoinFace | null): string {
  return `<span class="coin"><svg class="coin-shadow" viewBox="0 0 52 16" width="52" height="14" aria-hidden="true">${coinShadowInner()}</svg><svg class="coin-disc" width="52" height="52" viewBox="0 0 64 64" aria-hidden="true">${coinDiscInner(index, outgoing, incoming)}</svg></span>`;
}

export function cardShadowInner(): string {
  return `
    <ellipse cx="60" cy="8" rx="36" ry="4" fill="#6a5344" opacity="0.1"/>
    <ellipse cx="36" cy="9" rx="5" ry="1.6" fill="#6a5344" opacity="0.16"/>
    <ellipse cx="54" cy="7" rx="3.5" ry="1.4" fill="#5a5046" opacity="0.14"/>
    <ellipse cx="72" cy="10" rx="6" ry="1.7" fill="#6a5344" opacity="0.15"/>
    <ellipse cx="88" cy="8" rx="3" ry="1.2" fill="#7a6a58" opacity="0.12"/>`;
}

export function cardMotifInner(): string {
  return `
    <path d="M28 46c16 10 40 8 62-4 4 8 2 14-2 18-20 6-44 4-60 0-4-6-4-12 0-14z" fill="#c4a574" opacity="0.16"/>
    <path d="M34 108c12 16 36 22 54 8 4 10 0 20-8 26-16 6-36 2-46-8-4-8-4-18 0-26z" fill="#5c6a74" opacity="0.1"/>
    <path d="M36 96c10-12 18-8 22 2 8-14 20-10 24 2-6 10-16 8-22 2-8 8-16 6-24-6z" fill="#8d3b2c" opacity="0.13"/>
    <ellipse cx="48" cy="132" rx="7" ry="2.4" fill="#6a5344" opacity="0.1"/>
    <ellipse cx="70" cy="126" rx="4" ry="1.6" fill="#6a5344" opacity="0.12"/>
    <ellipse cx="84" cy="138" rx="5" ry="1.8" fill="#5a5046" opacity="0.1"/>
    <g fill="none" stroke-linecap="round">
      <path d="M40 92c8-8 12-4 16 2 6-8 14-6 16 2-6 6-12 4-16 0-6 6-12 4-16-4z" stroke="#5c4630" stroke-width="1.5" opacity="0.35"/>
      <path d="M42 90c8-8 12-4 16 2 6-8 12-5 14 2-6 6-10 4-14 0-6 6-12 4-16-4z" stroke="#c4a15a" stroke-width="1.25" opacity="0.9"/>
      <path d="M48 108c6 6 4 12-4 14 10 2 16-4 14-10" stroke="#c4a15a" stroke-width="1.15" opacity="0.85"/>
      <path d="M70 104c8-2 12 4 8 10-6 2-10-2-8-6" stroke="#c4a15a" stroke-width="1.1" opacity="0.8"/>
      <path d="M58 96c4 1 6 4 5 7" stroke="#f4ecd9" stroke-width="1" opacity="0.8"/>
    </g>
    <path d="M32 36h12M32 36v14" fill="none" stroke="#3a2a22" stroke-width="0.8" opacity="0.35"/>
    <path d="M88 36h-12M88 36v14" fill="none" stroke="#3a2a22" stroke-width="0.8" opacity="0.35"/>
    <path d="M32 154h12M32 154v-14" fill="none" stroke="#3a2a22" stroke-width="0.8" opacity="0.3"/>
    <path d="M88 154h-12M88 154v-14" fill="none" stroke="#3a2a22" stroke-width="0.8" opacity="0.3"/>
  `;
}
