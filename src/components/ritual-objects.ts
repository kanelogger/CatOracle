/** Timing shared by the app and the offline page.
 *  The pictures themselves live in public/art. See ritual-sources.json.
 */

export type CoinFace = "blank" | "head" | "tail";

export const RITUAL_MS = {
  reduced: 50,
  tube: 1800,
  coin: 1200,
  card: 1200,
  settle: 900,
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

/** 「字」「背」are not painted on the source coin. The type sits on the bitmap so the two faces stay readable. */
export function coinFaceMark(face: CoinFace | null): string {
  if (face === "head") return "字";
  if (face === "tail") return "背";
  return "";
}

export function ritualCoinSlot(outgoing: CoinFace, incoming: CoinFace | null, coinSrc: string, shadowSrc: string): string {
  return `<span class="coin"><img class="coin-shadow" src="${shadowSrc}" alt=""><span class="coin-disc"><img src="${coinSrc}" alt=""><span class="coin-mark coin-mark-out">${coinFaceMark(outgoing)}</span><span class="coin-mark coin-mark-in">${coinFaceMark(incoming)}</span></span></span>`;
}
