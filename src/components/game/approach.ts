import { useLayoutEffect, type RefObject } from "react";
import type { Method } from "@/lib/game";
import { gatherMs, gatherOnTable, type CounterView } from "./card-camera";
import { fanLayout } from "./tarot-deck";

export type PropOrigin = CounterView & { cards?: CounterView };

// Measure the visible prop before removing the invitation. A covered counter
// on a small screen should not send a prop flying out from behind the text.
export function counterOrigin(method: Method): PropOrigin | undefined {
  if (matchMedia("(prefers-reduced-motion: reduce)").matches) return;
  const target = document.querySelector<HTMLElement>('[data-counter="' + method + '"]');
  if (!target) return;
  const { left, top, width, height } = target.getBoundingClientRect();
  const x = left + width / 2, y = top + height / 2;
  if (width < 1 || !target.contains(document.elementFromPoint(x, y))) return;
  const plate = method === "tarot" && document.querySelector('[data-table-cards="tarot"]')?.getBoundingClientRect();
  const cards = plate && plate.width && plate.height
    ? { x: plate.x + plate.width / 2, y: plate.y + plate.height / 2, width: plate.width, height: plate.height }
    : undefined;
  return { x, y, width, height, cards };
}

type Size = { width: number; height: number };

// The portrait has a 514 x 122 px tray around the 329 px coin target.
// Its coins are 90 px apart at the centre. The playable positions are
// farther apart, below centre, leaving room to build the hexagram.
export function approachPose(method: Method, origin: PropOrigin, size: Size, viewport: Size) {
  const coins = method === "coins";
  const source = origin.width / 329;
  const { width, height } = size;
  const desiredScale = coins ? (514 * source) / (0.91 * width)
    : method === "lot" ? origin.height / height : 0.64;
  const scale = Math.min(desiredScale, (viewport.width - 16) / width, 1);
  const angle = coins ? Math.acos(Math.min(1, (122 * source) / (height * scale)))
    : method === "tarot" ? Math.PI / 3 : 0;
  const lens = Math.max(1400, height * 4.5);
  const near = 1 - (height * Math.sin(angle)) / (2 * lens);
  const halfHeight = (height * scale * Math.cos(angle)) / (2 * near);
  const halfWidth = Math.min(viewport.width / 2, width * scale / (2 * near));
  const x = Math.min(viewport.width - halfWidth, Math.max(halfWidth, origin.x));
  // Leave space for the front wall of the tray and its contact shadow.
  const y = Math.min(viewport.height - halfHeight - 12, origin.y - (coins ? 2 * source : 0));
  const spread = coins ? Math.min(1, (90 * source) / (0.256 * width * scale)) : 1;
  return { x, y, scale, angle, lens, spread, halfHeight, halfWidth };
}

// Animate a single camera move around the live pieces. Keep their own
// transforms free for gestures, card shuffling and individual coin poses.
export function useApproach(
  surface: RefObject<HTMLElement | null>,
  method: Method,
  start?: PropOrigin,
) {
  useLayoutEffect(() => {
    const el = surface.current;
    if (!el?.animate || !start || matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const end = el.getBoundingClientRect();
    const tray = el.querySelector<HTMLElement>("[data-instrument]")?.getBoundingClientRect();
    const size = tray ?? { width: end.height * 0.43, height: end.height * 0.65 };
    if (!size.width || !size.height) return;
    const pose = approachPose(method, start, size, { width: innerWidth, height: innerHeight });
    const x = pose.x - end.left - end.width / 2, y = pose.y - end.top - end.height / 2;
    const lift = Math.min(48, end.height * 0.09);
    const duration = method === "tarot" ? gatherMs : 470;
    const pieces = start.cards ? Array.from(el.querySelectorAll<HTMLElement>("[data-tarot-slot]")) : [];
    const gather = start.cards && pieces.length >= 3 ? start.cards : undefined;
    const camera = (t: number) => {
      if (gather) return "none";
      const left = 1 - t;
      const top = y * left - 4 * lift * t * left;
      return `translate(${x * left}px,${top}px) scale(${t + left * pose.scale}) perspective(${pose.lens}px) rotateX(${pose.angle * left}rad)`;
    };
    // Use the same timeline and the same step for the backdrop and the
    // playable prop. A pair of separate fades left a few empty frames.
    const table = el.closest("[data-pavilion]")?.querySelector<HTMLElement>("[data-play-surface]");
    const cut = 75 / duration;
    const backdrop = table?.animate([
      { opacity: 0, easing: "step-end" },
      { opacity: 1, offset: cut },
      { opacity: 1 },
    ], { duration });
    const motion = el.animate([
      { transform: camera(0), opacity: 0, easing: "step-end" },
      { transform: camera(0), opacity: 1, offset: cut },
      { transform: camera(0.05), opacity: 1, offset: 0.31, easing: "ease-in" },
      { transform: camera(0.56), opacity: 1, offset: 0.64, easing: "ease-out" },
      { transform: camera(1), opacity: 1 },
    ], { duration });
    const flights: Animation[] = [];
    if (gather) {
      const { cardWidth, closeWidth } = fanLayout(el.clientWidth, el.clientHeight);
      const area = { x: end.x + end.width / 2, y: end.y + end.height / 2, width: end.width, height: end.height };
      flights.push(...gatherOnTable(pieces, gather, area, cardWidth, closeWidth));
    }
    const row = el.querySelector<HTMLElement>("[data-coin-row]");
    const slide = row?.animate([
      { translate: "0 -50%", scale: pose.spread + " 1" },
      { translate: "0 -50%", scale: pose.spread + " 1", offset: 0.31, easing: "ease-in-out" },
      { translate: "0 0%", scale: "1 1" },
    ], { duration });
    // If the player starts immediately, hand over control at the first
    // pointer contact. Never make them wait or ask for confirmation.
    const settle = () => {
      backdrop?.finish();
      motion.finish();
      slide?.finish();
      flights.forEach(flight => flight.finish());
    };
    el.addEventListener("pointerdown", settle, { once: true });
    return () => {
      el.removeEventListener("pointerdown", settle);
      backdrop?.cancel();
      motion.cancel();
      slide?.cancel();
      flights.forEach(flight => flight.cancel());
    };
  }, [surface, method, start]);
}
