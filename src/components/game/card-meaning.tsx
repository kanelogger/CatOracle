import { baseMeaning } from "@/lib/game/tarot-meanings";
import type { TarotCard } from "@/lib/ritual/tarot";

export function CardMeaning({ card, reversed }: { card: Pick<TarotCard, "index">; reversed: boolean }) {
  return (
    <div data-card-meaning={reversed ? "reversed" : "upright"}>
      <p>{baseMeaning(card, reversed)}</p>
    </div>
  );
}
