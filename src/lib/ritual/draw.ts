import { LINE_NAMES, type CoinCast } from "./iching";

export type RandomInt = (maxExclusive: number) => number;

export const secureRandomInt: RandomInt = (maxExclusive) => {
  const limit = Math.floor(0x1_0000_0000 / maxExclusive) * maxExclusive;
  const buffer = new Uint32Array(1);
  do crypto.getRandomValues(buffer);
  while (buffer[0] >= limit);
  return buffer[0] % maxExclusive;
};

export function changingText(cast: CoinCast): string {
  return cast.changing.length ? cast.changing.map((line) => `${LINE_NAMES[line - 1]}爻`).join("、") : "无变爻";
}
