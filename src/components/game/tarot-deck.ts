import { secureRandomInt, type RandomInt } from "@/lib/ritual/draw";
import { TAROT } from "@/lib/ritual/tarot";

export type DealtCard = Readonly<{ index: number; reversed: boolean }>;

/** Both identity and orientation belong to the card before the player touches it. */
export function shuffledDeck(random: RandomInt = secureRandomInt): DealtCard[] {
  const cards = TAROT.map(({ index }) => ({ index, reversed: random(2) === 1 }));
  for (let i = cards.length - 1; i > 0; i--) {
    const j = random(i + 1);
    [cards[i], cards[j]] = [cards[j], cards[i]];
  }
  return cards;
}

/** Positions are relative to the middle of the available play area, in CSS pixels. */
export function fanLayout(width: number, height: number) {
  const rows = width < 740 && height > width * 0.59 ? 2 : 1;
  const count = Math.ceil(TAROT.length / rows);
  const rowHeight = height / rows;
  // Leave room for the corners of the rotated end cards, even on landscape phones.
  const span = Math.min(width, rowHeight * 2.84);
  const cardWidth = Math.min(rowHeight * 0.33, span * (rows === 1 ? 0.17 : 0.238), 258);
  const arc = rows === 1 ? 0.54 : 0.38;
  const halfSpan = Math.max(0, span / 2 - cardWidth * 0.89);
  const radius = halfSpan / Math.sin(arc);
  const depth = radius * (1 - Math.cos(arc));
  const step = (arc * 2) / (count - 1);
  const exposed = radius * Math.sin(step) + (cardWidth * (1 - Math.cos(step))) / 2;
  // The next card's left edge in the current card's local coordinates.
  const seam = { x: radius * Math.tan(step) - cardWidth * (1 / Math.cos(step) - 1) / 2, angle: -step };
  const slots = TAROT.map((_, i) => {
    const angle = (((i % count) * 2) / (count - 1) - 1) * arc;
    const x = Math.sin(angle) * radius;
    const y =
      (Math.floor(i / count) + 0.5) * rowHeight -
      height / 2 +
      radius * (1 - Math.cos(angle)) -
      depth / 2 +
      cardWidth * 0.09;
    // A button's centre must lie in the visible strip, not underneath the next card.
    const hitWidth = i % count === count - 1 ? cardWidth : Math.min(exposed, cardWidth);
    const offset = (cardWidth - hitWidth) / 2;
    return {
      x,
      y,
      angle,
      hitWidth,
      hitX: x - Math.cos(angle) * offset,
      hitY: y - Math.sin(angle) * offset,
      seam: i % count === count - 1 ? null : seam,
    };
  });
  return {
    slots,
    count,
    cardWidth,
    closeWidth: Math.min(width * 0.7, height * 0.59, 410),
  };
}

/** Use the visible hit on the original row. In the gaps, x is measured from
 * the table centre, independent of where the finger first touched the card. */
export function sweptSlot(layout: ReturnType<typeof fanLayout>, initial: number, x: number, hit?: number) {
  const { count, slots } = layout;
  const first = Math.floor(initial / count) * count;
  if (hit !== undefined && hit >= first && hit < first + count) return hit;
  let nearest = first;
  for (let i = first + 1; i < first + count; i++) {
    if (Math.abs(slots[i].hitX - x) < Math.abs(slots[nearest].hitX - x)) nearest = i;
  }
  return nearest;
}

/** Moving through the edge exposes the illustration, after which switching is locked. */
export function turnOnRelease(turn: number): number {
  if (Math.abs(turn) >= 0.5) return Math.sign(turn);
  if (Math.abs(turn) < 0.1) return 0;
  return Math.sign(turn) * Math.min(0.4, Math.abs(turn));
}
