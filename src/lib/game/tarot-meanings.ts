import source from "../../../docs/art-reference/closeai/tarot-meanings.json";
import { TAROT, type TarotCard } from "../ritual/tarot";

// The JSON keys are unique across all 78 cards. The printed numbers repeat by
// suit and the Chinese names of some paintings differ from the reference.
const meanings: Record<number, (typeof source)[keyof typeof source]> = source;
type CardRef = Pick<TarotCard, "index">;

export function baseMeaning(card: CardRef, reversed: boolean): string {
  const entry = meanings[card.index];
  return reversed ? entry.reversed_interpretation : entry.upright_interpretation;
}

export function meaningKeywords(card: CardRef, reversed: boolean): string {
  const entry = meanings[card.index];
  return (reversed ? entry.reversed_keywords : entry.upright_keywords).replace(/[,，]\s*/g, " / ");
}

// Only the major arcana have paintings and participate in a draw.
export const atlasCards = Object.entries(source).map(([key, entry]) => {
  const index = Number(key);
  const painting = TAROT[index];
  return {
    index,
    name: painting?.name ?? entry.name_cn,
    sourceName: entry.name_cn,
    english: entry.name_en,
    numeral: painting?.numeral ?? "",
  };
});
