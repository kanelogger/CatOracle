import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import { RevealedCard } from "../src/components/game/tarot";
import { warmCardSky, warmSky } from "../src/components/game/sky";
import { fanLayout, shuffledDeck, sweptSlot, turnOnRelease } from "../src/components/game/tarot-deck";
import { TAROT } from "../src/lib/ritual/tarot";

describe("Moon's tarot table", () => {
  it("warms one procedural sky and only hands it to a matching card, orientation and viewport", async () => {
    const photos = vi.fn();
    let frame = 0;
    const pending = new Set<number>();
    const screen = { innerWidth: 390, innerHeight: 844, setTimeout: vi.fn(), clearTimeout: vi.fn() };
    vi.stubGlobal("window", screen);
    vi.stubGlobal("document", { hidden: false });
    vi.stubGlobal("Image", photos);
    vi.stubGlobal("requestAnimationFrame", () => { pending.add(++frame); return frame; });
    vi.stubGlobal("cancelAnimationFrame", (id: number) => pending.delete(id));
    const card = { method: "tarot", index: 17, reversed: false } as const;
    try {
      const first = warmCardSky(card)!;
      expect(pending).toEqual(new Set([1]));
      const turned = warmCardSky({ ...card, reversed: true })!;
      first(false);
      expect(pending).toEqual(new Set([2]));
      const changed = warmCardSky({ ...card, reversed: true, index: 18 })!;
      turned(false);
      expect(pending).toEqual(new Set([3]));
      changed(false);
      expect(pending.size).toBe(0);

      const small = warmCardSky(card)!;
      screen.innerWidth = 1440;
      const large = warmCardSky(card)!;
      small(false);
      expect(pending).toEqual(new Set([5]));
      expect(screen.setTimeout).not.toHaveBeenCalled();
      large(true);
      const handoff = warmSky(card);
      expect(frame).toBe(5);
      expect(photos).not.toHaveBeenCalled();
      screen.setTimeout.mock.calls.at(-1)![0]();
      await handoff;
      expect(pending.size).toBe(0);
    } finally {
      vi.unstubAllGlobals();
    }
  });

  it.each([false, true])("renders a readable result before the illustration loads (reversed: %s)", reversed => {
    const card = TAROT[18];
    const html = renderToStaticMarkup(createElement(RevealedCard, { index: card.index, reversed }));
    expect(html).toContain(`aria-label="${card.name} · ${reversed ? "逆位" : "正位"}"`);
    expect(html).toMatch(/<img\b[^>]*decoding="async"/);
    expect(html).toContain(`<strong>${card.name}</strong>`);
    expect(html).toContain(`${card.numeral} · ${reversed ? "逆位" : "正位"}`);
  });

  it("deals each card exactly once and shuffles it along with its own orientation", () => {
    let calls = 0;
    const deck = shuffledDeck(() => calls++ === 18 ? 1 : 0);
    expect(deck).toHaveLength(TAROT.length);
    expect(deck.map(card => card.index).sort((a, b) => a - b)).toEqual(TAROT.map(card => card.index));
    expect(deck.filter(card => card.reversed)).toEqual([{ index: 18, reversed: true }]);
    expect(deck[18]).toEqual({ index: 19, reversed: false });
    expect(deck[17]).toEqual({ index: 18, reversed: true });
    expect(calls).toBe(TAROT.length * 2 - 1);
  });

  it("supports a partial turn in either direction, and commits as the face becomes visible", () => {
    for (const sign of [-1, 1]) {
      expect(turnOnRelease(.05 * sign)).toBe(0);
      expect(turnOnRelease(.31 * sign)).toBeCloseTo(.31 * sign);
      expect(turnOnRelease(.49 * sign)).toBeCloseTo(.40 * sign);
      expect(turnOnRelease(.50 * sign)).toBe(sign);
      expect(turnOnRelease(2 * sign)).toBe(sign);
    }
  });

  it.each([[306, 302], [367, 448], [524, 173], [728, 520], [1040, 410], [1700, 700]])(
    "keeps the edges of the hand inside the %i × %i play area", (width, height) => {
      const { slots, count, cardWidth, closeWidth } = fanLayout(width, height);
      expect(slots).toHaveLength(22);
      expect(count).toBe(width < 740 && height > width * .59 ? 11 : 22);
      expect(closeWidth * 1.5).toBeLessThan(height);
      for (const { x, y, angle } of slots) {
        const c = Math.cos(angle);
        const s = Math.abs(Math.sin(angle));
        expect(Math.abs(x) + cardWidth * (c / 2 + .75 * s)).toBeLessThan(width / 2);
        expect(Math.abs(y) + cardWidth * (.75 * c + s / 2)).toBeLessThan(height / 2);
      }
    },
  );

  it.each([[306, 318], [374, 543], [628, 182], [1200, 495], [1720, 758]])(
    "keeps all 22 contact points exposed and stops swipes at row edges at %i × %i", (width, height) => {
      const layout = fanLayout(width, height);
      const { slots, count, cardWidth } = layout;
      for (const [i, here] of slots.entries()) {
        // Intersect the CSS hit centre with the unshifted card rectangles, top first.
        const touched = slots.map((slot, n) => {
          const x = here.hitX - slot.x, y = here.hitY - slot.y;
          const c = Math.cos(slot.angle), s = Math.sin(slot.angle);
          return Math.abs(c * x + s * y) < cardWidth / 2 && Math.abs(c * y - s * x) < cardWidth * 0.75 ? n : -1;
        });
        expect(Math.max(...touched)).toBe(i);
        // The contact shadow follows the next card's physical left edge,
        // including the tilt. Each row ends with an uncovered top card.
        if (here.seam) {
          const next = slots[i + 1];
          for (const dy of [-0.5, 0, 0.5]) {
            const y = dy * cardWidth;
            const x = here.seam.x + y * Math.tan(here.seam.angle) - cardWidth / 2;
            const dx = here.x + x * Math.cos(here.angle) - y * Math.sin(here.angle) - next.x;
            const dyWorld = here.y + x * Math.sin(here.angle) + y * Math.cos(here.angle) - next.y;
            expect(dx * Math.cos(next.angle) + dyWorld * Math.sin(next.angle)).toBeCloseTo(-cardWidth / 2, 5);
          }
        } else {
          expect((i + 1) % count).toBe(0);
        }
        const start = Math.floor(i / count) * count;
        expect(sweptSlot(layout, i, -width)).toBe(start);
        expect(sweptSlot(layout, i, width)).toBe(start + count - 1);
        for (let j = start; j < start + count; j++) {
          expect(sweptSlot(layout, i, slots[j].hitX)).toBe(j);
        }
      }
    },
  );

  it("honours the visible part of a tilted card and keeps an off-row drag on its starting row", () => {
    const layout = fanLayout(374, 543);
    const { slots, count } = layout;
    expect(count).toBe(11);
    for (const row of [0, count]) {
      const last = row + count - 1;
      const sixth = row + 5;
      // A point well inside the fully exposed last card can be nearer the
      // centre of its narrow neighbour. A direct hit takes precedence.
      const x = slots[last].hitX - slots[last].hitWidth * 0.36;
      expect(sweptSlot(layout, sixth, x)).toBe(last - 1);
      expect(sweptSlot(layout, sixth, x, last)).toBe(last);
      expect(sweptSlot(layout, last, slots[sixth].hitX, (sixth + count) % 22)).toBe(sixth);
    }
  });

  it("keeps a moving selection on the starting row through reversals and a final off-row release", () => {
    const layout = fanLayout(374, 543);
    const { slots } = layout;
    let current = 21;
    for (const [hit, expected] of [[16, 16], [2, 13], [19, 19], [9, 20], [5, 16]]) {
      current = sweptSlot(layout, current, slots[hit].hitX, hit);
      expect(current).toBe(expected);
    }
  });
});
