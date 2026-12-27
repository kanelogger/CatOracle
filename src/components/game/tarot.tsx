"use client";

import {
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  type CSSProperties,
  type KeyboardEvent,
  type PointerEvent,
} from "react";
import { TAROT } from "@/lib/ritual/tarot";
import { HOST_NAMES } from "@/lib/game/identity";
import { CARD_BACK_SRC, TarotArtwork } from "../art";
import { useApproach, type PropOrigin } from "./approach";
import { gatherMs, pilePose, tablePose } from "./card-camera";
import { foley } from "./foley";
import { fanLayout, shuffledDeck, sweptSlot, turnOnRelease, type DealtCard } from "./tarot-deck";
import styles from "./tarot.module.css";

type Props = {
  counter?: PropOrigin;
  sound: boolean;
  onReveal: (card: DealtCard, flight?: CardFlight) => void;
};

export type CardFlight = { rect: DOMRect; angle: number };

type Drag = {
  id: number;
  slot: number;
  startX: number;
  startY: number;
  x: number;
  y: number;
  fromTurn: number;
  time: number;
  power: number;
  travelled: number;
  mode: "tap" | "browse" | "pull" | "turn";
};

function lessMotion() {
  return window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}

function useTableSize() {
  const area = useRef<HTMLDivElement>(null);
  const [size, setSize] = useState({ width: 0, height: 0 });
  useLayoutEffect(() => {
    const el = area.current!;
    const measure = () => setSize({ width: el.clientWidth, height: el.clientHeight });
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(el);
    return () => observer.disconnect();
  }, []);
  return { area, ...size };
}

const clamp = (x: number, limit = 1) => Math.max(-limit, Math.min(limit, x));

// The result owns the flip. Measure its actual slot so the same motion lands
// correctly beside the text on desktop and above it on a narrow screen.
export function RevealedCard({ index, reversed, flight }: DealtCard & { flight?: CardFlight }) {
  const slot = useRef<HTMLDivElement>(null);
  const [loaded, setLoaded] = useState(false);
  const card = TAROT[index];
  useLayoutEffect(() => {
    const el = slot.current!;
    const img = el.querySelector("img");
    if (img?.complete && img.naturalWidth) setLoaded(true);
    if (!flight) return;
    const { rect: from, angle } = flight;
    const to = el.getBoundingClientRect();
    if (!to.height) return;
    const x = from.left - to.left + (from.width - to.width) / 2;
    const y = from.top - to.top + (from.height - to.height) / 2;
    el.style.setProperty("--flip-start",
      `translate(${x}px, ${y}px) scale(${from.height / to.height}) perspective(1400px) rotateY(${angle}deg)`);
  }, [flight]);
  return (
    <div data-omen="" ref={slot} onLoadCapture={() => setLoaded(true)}>
      <div className={styles.landing} style={flight && { "--oracle-back": `url("${CARD_BACK_SRC}")` } as CSSProperties}>
        <div className={styles.face}>
          <TarotArtwork eager card={card} reversed={reversed} />
          {!loaded && (
            <div className={styles.textFace} aria-hidden="true">
              <strong>{card.name}</strong>
              {card.numeral} · {reversed ? "逆位" : "正位"}
              <small>插画暂未载入</small>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

export function TarotTable({ counter, sound, onReveal }: Props) {
  const { area, width, height } = useTableSize();
  useApproach(area, "tarot", counter);
  const layout = fanLayout(width, height);
  const { slots, count, cardWidth, closeWidth } = layout;
  const [deck, setDeck] = useState<DealtCard[]>([]);
  const [phase, setPhase] = useState<"stack" | "deal" | "fan" | "picked">("stack");
  const [hover, setHover] = useState<number | null>(null);
  const [chosen, setChosen] = useState<number | null>(null);
  const [turn, setTurn] = useState(0);
  const [pull, setPull] = useState({ x: 0, y: 0 });
  const cards = useRef<Array<HTMLButtonElement | null>>([]);
  const drag = useRef<Drag | null>(null);
  const committed = useRef(false);
  const front = chosen === null ? null : deck[chosen];
  const fan = phase === "fan";
  const ready = fan || phase === "picked";
  const active = hover ?? Math.floor(count / 2);
  const pan = (slot: number) => clamp((slots[slot].hitX * 2) / Math.max(1, width));

  useEffect(() => {
    if (phase === "stack") {
      const timer = window.setTimeout(
        () => {
          setDeck(shuffledDeck());
          setPhase("deal");
        },
        lessMotion() ? 0 : deck.length ? 440 : counter?.cards ? gatherMs : 240,
      );
      return () => clearTimeout(timer);
    }
    if (phase === "deal") {
      const timer = window.setTimeout(() => setPhase("fan"), lessMotion() ? 0 : 680);
      return () => clearTimeout(timer);
    }
  }, [phase, deck.length, counter]);

  useLayoutEffect(() => {
    const card = chosen === null ? null : cards.current[chosen];
    if (!card) return;
    // Pointerup reveals the card. Suppress the compatibility click that
    // touch browsers can retarget to the newly mounted meaning button.
    const preventClick = (event: TouchEvent) => {
      if (event.cancelable && event.touches.length === 1) event.preventDefault();
    };
    card.addEventListener("touchstart", preventClick, { passive: false });
    return () => card.removeEventListener("touchstart", preventClick);
  }, [chosen]);

  useEffect(() => {
    if (!front || chosen === null) return;
    // The face points away from the viewer until halfway through the flip.
    // Decode it during the lift so the first visible frame needn't do it.
    const image = cards.current[chosen]?.querySelector("img");
    void image?.decode?.().catch(() => {});
    const motion = window.matchMedia("(prefers-reduced-motion: reduce)");
    if (motion.matches) return;
    let live = true;
    let release: ((revealed: boolean) => void) | undefined;
    // Ignore a quick change of mind or an immediate keyboard flip. The
    // existing artwork preload is independent of this background work.
    const timer = window.setTimeout(() => {
      void import("./sky").then(({ warmCardSky }) => {
        if (live && !committed.current) release = warmCardSky({ method: "tarot", ...front });
      }).catch(() => {});
    }, 150);
    function stop() {
      if (!live) return;
      live = false;
      window.clearTimeout(timer);
      release?.(committed.current);
    }
    motion.addEventListener("change", stop);
    return () => {
      motion.removeEventListener("change", stop);
      stop();
    };
  }, [front, chosen]);

  function shuffle() {
    if (!fan || drag.current) return;
    setHover(null);
    setPhase("stack");
    if (sound) foley("shuffle", 0.76, 0);
  }

  function preview(slot: number, power = 0.25) {
    setHover(slot);
    if (sound && active !== slot) foley("slide", power, pan(slot), "browse");
  }

  function pick(i: number, power = 0.56) {
    if (!fan || drag.current) return;
    setHover(i);
    setChosen(i);
    setPhase("picked");
    cards.current[i]?.focus({ preventScroll: true });
    if (sound) foley("slide", power, pan(i));
  }

  function putBack() {
    if (committed.current) return;
    if (phase !== "picked" || drag.current || chosen === null) return;
    setTurn(0);
    setHover(chosen);
    setChosen(null);
    setPhase("fan");
    cards.current[chosen]?.focus({ preventScroll: true });
    if (sound) foley("slide", 0.47, pan(chosen));
  }

  function flip(direction = turn > 0 ? 1 : -1, power = 0.65) {
    if (phase !== "picked" || drag.current || committed.current || !front || chosen === null) return;
    committed.current = true;
    // Read the painted angle, including a drag still catching up to the finger.
    // The destination's front faces us at zero, one half-turn from the back.
    const lift = cards.current[chosen]?.querySelector<HTMLElement>("[data-turn]");
    let flight: CardFlight | undefined;
    if (lift && !lessMotion()) {
      const angle = parseFloat(getComputedStyle(lift).getPropertyValue("--oracle-turn"));
      flight = { rect: lift.getBoundingClientRect(), angle: (Number.isFinite(angle) ? angle : turn * 180) - direction * 180 };
    }
    if (sound) foley("flip", power, direction * 0.4);
    onReveal(front, flight);
  }

  function keyDown(event: KeyboardEvent<HTMLButtonElement>, i: number) {
    if (!ready || drag.current) return;
    if (event.repeat && (event.key === "Enter" || event.key === " ")) event.preventDefault();
    if (phase === "picked") {
      if (event.key === "Escape") {
        event.stopPropagation();
        putBack();
      } else if (event.key === "ArrowLeft" || event.key === "ArrowRight") {
        event.preventDefault();
        if (!event.repeat) flip(event.key === "ArrowLeft" ? -1 : 1);
      }
      return;
    }
    const next: Record<string, number> = {
      ArrowLeft: i - 1,
      ArrowRight: i + 1,
      ArrowUp: i - count,
      ArrowDown: i + count,
      Home: 0,
      End: deck.length - 1,
    };
    if (!(event.key in next)) return;
    event.preventDefault();
    const slot = Math.max(0, Math.min(next[event.key], deck.length - 1));
    preview(slot);
    cards.current[slot]?.focus({ preventScroll: true });
  }

  function slotAt(event: PointerEvent<HTMLButtonElement>) {
    const hit = document.elementFromPoint(event.clientX, event.clientY)?.closest<HTMLElement>("[data-tarot-slot]");
    return hit && area.current?.contains(hit) ? Number(hit.dataset.tarotSlot) : undefined;
  }

  function start(event: PointerEvent<HTMLButtonElement>, slot: number) {
    if (!ready || drag.current || !event.isPrimary || event.button !== 0) return;
    // Touch target expansion may redirect a tap to a neighbour in a dense fan.
    // Prefer the card the user can actually see directly beneath their fingertip.
    if (fan && event.pointerType === "touch") {
      event.preventDefault();
      slot = slotAt(event) ?? slot;
    }
    event.currentTarget.setPointerCapture(event.pointerId);
    drag.current = {
      id: event.pointerId,
      slot,
      startX: event.clientX,
      startY: event.clientY,
      x: 0,
      y: 0,
      fromTurn: turn,
      mode: fan ? "tap" : "turn",
      time: event.timeStamp,
      power: 0.28,
      travelled: 0,
    };
    setHover(slot);
  }

  function move(event: PointerEvent<HTMLButtonElement>, slot: number) {
    const hand = drag.current;
    // A fan expanding under a stationary cursor causes pointerenter events.
    // Follow real movement only, and keep the card activated by Enter in sync.
    if (!hand && fan && event.pointerType === "mouse" && !event.buttons) {
      if ((event.movementX || event.movementY) && slot !== hover) {
        preview(slot);
        if (area.current?.contains(document.activeElement)) {
          event.currentTarget.focus({ preventScroll: true });
        }
      }
      return;
    }
    if (!hand || hand.id !== event.pointerId) return;
    const x = event.clientX - hand.startX;
    const y = event.clientY - hand.startY;
    const distance = Math.hypot(x - hand.x, y - hand.y);
    if (!distance) return;
    const speed = distance / Math.max(8, event.timeStamp - hand.time);
    hand.travelled = Math.max(hand.travelled, Math.hypot(x, y));
    hand.power = Math.min(1, 0.25 + 0.6 * speed);
    hand.time = event.timeStamp;
    hand.x = x;
    hand.y = y;
    if (hand.mode === "turn") {
      const rotation = hand.fromTurn + x / Math.max(1, closeWidth * 0.84);
      if (Math.abs(rotation) >= 0.5) {
        drag.current = null;
        flip(Math.sign(rotation), hand.power);
      } else {
        setTurn(rotation);
      }
      return;
    }
    // Once a horizontal sweep has started, following the arc cannot pull a card
    // accidentally. A short vertical pull, on the other hand, picks it directly.
    if (hand.mode === "tap" && hand.travelled >= 9) {
      hand.mode = Math.abs(y) > Math.abs(x) * 1.35 ? "pull" : "browse";
    }
    if (hand.mode === "browse" && area.current) {
      // Pointer capture keeps event.target on the starting card throughout the sweep.
      const table = area.current.getBoundingClientRect();
      const target = sweptSlot(layout, hand.slot, event.clientX - table.left - table.width / 2, slotAt(event));
      // sweptSlot never leaves this row. Record even a last move delivered
      // on pointerup, before React has painted the new highlight.
      hand.slot = target;
      if (target !== hover) preview(target, hand.power * 0.55);
    }
    if (hand.mode === "pull") setPull({ x: clamp(x, width * 0.3), y: clamp(y, height * 0.35) });
  }

  function finish(event: PointerEvent<HTMLButtonElement>, cancel = false) {
    if (!cancel && drag.current) move(event, drag.current.slot); // A flick may have only down/up events.
    const hand = drag.current;
    if (!hand || event.pointerId !== hand.id) return;
    drag.current = null;
    setPull({ x: 0, y: 0 });
    if (cancel) {
      setTurn(hand.fromTurn);
      // An interrupted touch must not steal keyboard focus, or leave the
      // lit card somewhere other than the button that will receive Enter.
      if (fan && document.activeElement instanceof HTMLButtonElement) {
        const focused = cards.current.indexOf(document.activeElement);
        if (focused >= 0) setHover(focused);
      }
      return;
    }
    if (hand.mode === "turn") {
      if (hand.travelled < 6) flip();
      else setTurn(turnOnRelease(hand.fromTurn + hand.x / Math.max(1, closeWidth * 0.84)));
    } else if (hand.mode === "browse") {
      // Capture leaves focus on the first card. Enter must pick the last
      // raised card without revealing or picking anything on release.
      cards.current[hand.slot]?.focus({ preventScroll: true });
    } else {
      pick(hand.slot, hand.mode === "tap" ? 0.56 : hand.power);
    }
  }

  let message = `${HOST_NAMES.tarot}正在洗牌`;
  if (phase === "picked") message = Math.abs(turn) > 0.09 ? "继续滑动，或点牌翻开" : "";
  else if (fan) message = pull.y || pull.x ? "松手，抽出第 " + (active + 1) + " 张" : "";

  return (
    <section
      className={styles.table}
      data-phase={phase}
      data-gathering={phase === "stack" && !deck.length && !!counter?.cards || undefined}
      aria-label={`${HOST_NAMES.tarot}的塔罗牌桌`}
      style={{ "--oracle-back": `url("${CARD_BACK_SRC}")` } as CSSProperties}
    >
      <div ref={area} className={styles.area}>
        {slots.map(({ x, y, angle, hitWidth, seam }, i) => {
          const focused = chosen === i;
          const hot = active === i && fan;
          const rising = active === i && phase === "deal";
          const pulling = hot && Boolean(pull.x || pull.y);
          const hidden = chosen !== null && !focused;
          const stack = phase === "stack";
          const depth = i - (slots.length - 1) / 2;
          const pile = pilePose(depth, cardWidth, closeWidth);
          const edge = Math.min(i % count, count - 1 - (i % count));
          const cardX = focused ? 0 : hidden ? x * 1.14 : x;
          const cardY = focused ? 0 : y + (hidden ? height * 0.065 : 0);
          const tilt = focused ? 0 : (angle * 180) / Math.PI;
          const w = focused ? closeWidth : cardWidth;
          const heightRatio = pulling ? Math.min(1, Math.hypot(pull.x, pull.y) / Math.max(1, w * .75)) : 0;
          const glintX = clamp(((x + (pulling ? pull.x : 0)) * 2) / Math.max(1, width));
          const cast = hot || rising ? 0.065 + 0.1 * heightRatio : 0.016;
          return (
            <button
              key={i}
              type="button"
              data-tarot-slot={i}
              data-hot={hot}
              data-rising={rising || undefined}
              data-pull={pulling}
              data-focused={focused}
              className={styles.card}
              style={
                {
                  width: focused ? w : hitWidth,
                  height: w * 1.5,
                  opacity: hidden || !width ? 0 : 1,
                  transform: stack ? pile : tablePose(cardX, cardY, tilt, w),
                  "--pile": pile,
                  "--deal-delay": (edge * 16 + Math.floor(i / count) * 70) + "ms",
                  zIndex: focused || pulling ? slots.length + 1 : i,
                  "--stock": Math.max(0.55, w * 0.0035) + "px",
                  "--sheen-x": 42 - glintX * 50 + "%",
                  "--sheen-power": 0.13 - glintX * 0.06 + heightRatio * 0.21 + (hot ? 0.12 : 0),
                  "--shade-x": cast * w * 0.58 + "px",
                  "--shade-y": cast * w + "px",
                  "--shade-blur": (cast + 0.02) * w + "px",
                  "--tilt": hot ? -4 - heightRatio * 5 + "deg" : "0deg",
                  "--seam": seam && w ? (seam.x / w * 100) + "%" : undefined,
                  "--seam-tilt": seam ? seam.angle + "rad" : undefined,
                } as CSSProperties
              }
              aria-label={
                focused ? "翻开第 " + (i + 1) + " 张牌" : "抽出第 " + (i + 1) + " 张牌"
              }
              aria-description={focused ? "轻点或左右滑动翻牌，按 Esc 换一张。" : "用方向键选牌，按回车抽出。"}
              aria-hidden={hidden || !ready}
              tabIndex={ready && (focused || (fan && i === active)) ? 0 : -1}
              disabled={!ready || hidden}
              ref={(el) => {
                cards.current[i] = el;
              }}
              onFocus={() => {
                if (fan) setHover(i);
              }}
              onPointerDown={(event) => start(event, i)}
              onPointerMove={(event) => move(event, i)}
              onPointerUp={(event) => finish(event)}
              onPointerCancel={(event) => finish(event, true)}
              onLostPointerCapture={(event) => finish(event, true)}
              onKeyDown={(event) => keyDown(event, i)}
              onClick={(event) => {
                if (event.detail === 0) focused ? flip() : pick(i);
              }}
            >
              <span
                className={styles.lift}
                aria-hidden="true"
                data-turn={focused ? turn : undefined}
                style={
                  focused
                    ? { "--oracle-turn": turn * 180 + "deg", perspective: Math.max(1250, w * 4.8) } as CSSProperties
                    : pulling
                    ? {
                        transform:
                          "rotate(" + -tilt + "deg) translate(" + pull.x + "px, " + pull.y + "px) scale(1.07)",
                      }
                    : undefined
                }
              >
                <span className={styles.pivot}>
                  <span className={styles.back}>
                    {focused && <span className={styles.polish} />}
                    {fan && !hot && seam && <span className={styles.contact} data-raised={active === i + 1} />}
                  </span>
                  {focused && front && (
                    <span className={styles.front}>
                      <TarotArtwork eager card={TAROT[front.index]} reversed={front.reversed} />
                    </span>
                  )}
                </span>
                {hot && <span className={styles.glint} />}
              </span>
            </button>
          );
        })}
      </div>
      <div className={styles.actions}>
        <p role="status" className={ready ? "visually-hidden" : styles.hint}>
          {message}
        </p>
        {ready && (
          <button type="button" onClick={fan ? shuffle : putBack}>
            {fan ? "重新洗牌" : "换一张"}
          </button>
        )}
      </div>
    </section>
  );
}
