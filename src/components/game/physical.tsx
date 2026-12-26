"use client";

import { useEffect, useRef, useState, type CSSProperties, type KeyboardEvent, type PointerEvent } from "react";
import type { CoinLine } from "@/lib/ritual/iching";
import { lotInscription } from "@/lib/ritual/lots";
import { HOST_NAMES } from "@/lib/game/identity";
import { BaguaRing } from "@/components/art";
import {
  clamp,
  coinTimbre,
  countLine,
  fillTube,
  force,
  highestSlip,
  previewSlip,
  shake,
  tossCoins,
  warmPhysics,
  type CoinPose,
  type CoinTimbre,
  type Contact,
  type Face,
  type Handful,
  type Stroke,
} from "./physical-motion";
import { bambooPose, coinLight, coinThickness, lacquer } from "./physical-light";
import { castHint, seal, traceTarget } from "./physical-tally";
import { useApproach, type PropOrigin } from "./approach";
import { foley } from "./foley";
import styles from "./physical.module.css";
import lotStyles from "./physical-lot.module.css";

type Props = {
  counter?: PropOrigin;
  method: "lot" | "coins";
  onLot: (n: number) => void;
  onCoins: (lines: CoinLine[]) => void;
  onLotCommit?: (n: number) => void;
  onCoinsCommit?: (lines: CoinLine[], tosses: string[]) => void;
  sound: boolean;
};

const tap: Stroke = { dx: 0, dy: 0, distance: 0, ms: 0 };
const reduced = () => window.matchMedia("(prefers-reduced-motion: reduce)").matches;
const stickSrc = "/art/ritual-v1/lot-stick.webp";
const tubeSrc = "/art/pavilion/tube.webp";

// The same button becomes usable again after a throw, or changes to pickup.
// A held key must not take the player's next turn when the animation ends.
function preventRepeat(event: KeyboardEvent) {
  if (event.repeat && (event.key === "Enter" || event.key === " ")) event.preventDefault();
}

export function warmBamboo() {
  for (const src of [stickSrc, tubeSrc]) {
    const img = new Image();
    img.src = src;
    void img.decode().catch(() => {});
  }
}

/** The gesture surface and its button shortcut go through the same release.
 * Pointer cancellation drops the unfinished stroke without counting a turn. */
function useGesture(
  ready: boolean,
  release: (stroke: Stroke) => void,
  move?: (stroke: Stroke, deltaX: number, deltaY: number) => void,
  reset?: () => void,
) {
  const pointer = useRef<{ id: number; x: number; y: number; start: number; stroke: Stroke } | null>(null);
  const [offset, setOffset] = useState<Stroke | null>(null);
  function update(event: PointerEvent<HTMLButtonElement>) {
    const hand = pointer.current;
    if (!hand || event.pointerId !== hand.id) return;
    const dx = event.clientX - hand.x;
    const dy = event.clientY - hand.y;
    const x = dx - hand.stroke.dx;
    const y = dy - hand.stroke.dy;
    hand.stroke = {
      dx,
      dy,
      distance: hand.stroke.distance + Math.hypot(x, y),
      ms: Math.max(0, event.timeStamp - hand.start),
    };
    if (x || y) move?.(hand.stroke, x, y);
    setOffset(hand.stroke);
  }
  function cancel(event: PointerEvent<HTMLButtonElement>, abandon = true) {
    if (pointer.current?.id !== event.pointerId) return;
    pointer.current = null;
    setOffset(null);
    if (abandon) reset?.();
  }
  return {
    offset,
    trigger() {
      if (ready && !pointer.current) release(tap);
    },
    handlers: {
      onPointerDown(event: PointerEvent<HTMLButtonElement>) {
        if (!ready || pointer.current || event.button !== 0 || !event.isPrimary) return;
        event.currentTarget.setPointerCapture(event.pointerId);
        pointer.current = {
          id: event.pointerId,
          x: event.clientX,
          y: event.clientY,
          start: event.timeStamp,
          stroke: tap,
        };
        setOffset(tap);
      },
      onPointerMove: update,
      onPointerUp(event: PointerEvent<HTMLButtonElement>) {
        const hand = pointer.current;
        if (!hand || hand.id !== event.pointerId) return;
        update(event);
        cancel(event, false);
        if (ready) release(hand.stroke);
      },
      onPointerCancel: cancel,
      onLostPointerCapture: cancel,
      onClick(event: React.MouseEvent<HTMLButtonElement>) {
        if (event.detail === 0 && ready && !pointer.current) release(tap);
      },
    },
  };
}

function useSound(enabled: boolean) {
  const audible = useRef(enabled);
  const last = useRef({ bamboo: -100, stick: -100, coin: -100, throw: -100 });
  useEffect(() => {
    audible.current = enabled;
  }, [enabled]);
  return (name: keyof typeof last.current, power: number, pan: number, timbre?: CoinTimbre) => {
    if (!audible.current || !enabled) return;
    const now = performance.now();
    if (now - last.current[name] < (name === "coin" ? 22 : 68)) return;
    last.current[name] = now;
    foley(name, clamp(power, 0, 1), clamp(pan, -1, 1), timbre);
  };
}

const resting = Array<number>(12).fill(0);
const rhythm = [17, -34, 40, -46, 44, -36, 21];

// Each position has its own cut of bamboo. Reuse the same face, including
// the chipped paint and narrow gloss, all the way from the rim to pickup.
const stickFaces = resting.map((_, i) => {
  const reverse = [1, 3, 4, 7, 9, 10].includes(i);
  const stain = ["#ac531928", "#f7cc720d", "#853f152e", "#98461613"][i % 4];
  const paint = ["#8e1f187a", "#cd4b214d", "#651a1980", "#a8301866"][i % 4];
  return (
    <>
      <img src={stickSrc} alt="" draggable={false} style={reverse ? { transform: "scaleX(-1)" } : undefined} />
      <span className={lotStyles.grain} style={{
        "--stain": stain,
        "--paint": paint,
        "--chip-x": 20 + (i * 37) % 61 + "%",
        "--chip-y": 5.6 + (i * 17) % 38 / 10 + "%",
        "--gloss": 9 + (i * 29) % 62 + "%",
      } as CSSProperties} />
    </>
  );
});

function Bamboo({ counter, sound, onLot, onLotCommit }: Pick<Props, "counter" | "sound" | "onLot" | "onLotCommit">) {
  const surface = useRef<HTMLDivElement>(null);
  useApproach(surface, "lot", counter);
  const [phase, setPhase] = useState<"ready" | "shake" | "fall" | "pick" | "show">("ready");
  const [lift, setLift] = useState(resting);
  const [preview, setPreview] = useState<ReturnType<typeof previewSlip>>(null);
  const [chosen, setChosen] = useState<number | null>(null);
  const [tilt, setTilt] = useState(0);
  const [number, setNumber] = useState(0);
  const [kick, setKick] = useState(0);
  const [launch, setLaunch] = useState(() => bambooPose(0, 0, 0));
  const reflection = useRef(resting);
  const sticks = useRef<Handful | null>(null);
  const lock = useRef(false);
  const frame = useRef(0);
  const timer = useRef(0);
  const strike = useRef(0);
  const play = useSound(sound);
  useEffect(
    () => () => {
      cancelAnimationFrame(frame.current);
      window.clearTimeout(timer.current);
      window.clearTimeout(strike.current);
    },
    [],
  );

  function jostle(dx: number, dy: number, stroke?: Stroke) {
    sticks.current ??= fillTube();
    reflection.current = shake(sticks.current, reflection.current, dx, dy);
    const projected = stroke ? previewSlip(sticks.current, reflection.current, stroke) : null;
    setPreview(projected);
    if (!reduced()) setLift(projected?.heights ?? reflection.current);
  }

  const pickup = phase === "pick";
  const gesture = useGesture(
    phase === "ready" || pickup,
    (stroke) => {
      if (lock.current) return;
      lock.current = true;
      const brief = reduced();
      if (pickup) {
        play("bamboo", 0.25 + force(stroke) * 0.4, 0.26);
        setPhase("show");
        onLotCommit?.(number);
        timer.current = window.setTimeout(() => onLot(number), brief ? 430 : 980);
        return;
      }
      // Use the last rendered tip. A pointerup can carry another coordinate
      // that was never shown, or be the first movement in a very quick swipe.
      const selection = preview ?? (sticks.current && previewSlip(sticks.current, reflection.current, stroke));
      const power = selection ? force(stroke) : 0.55;
      setKick(power);
      function fall() {
        const index = selection?.slot ?? highestSlip(reflection.current);
        const result = sticks.current![index].number;
        const height = selection?.heights[index] ?? reflection.current[index];
        setLaunch(bambooPose(index, height, clamp((selection?.dx ?? stroke.dx) / 6, -12, 12)));
        setNumber(result);
        setChosen(index);
        setPreview(null);
        setLift(resting);
        setTilt(0);
        setPhase("fall");
        strike.current = window.setTimeout(() => play("stick", 0.5 + 0.46 * power, 0.36), brief ? 20 : 425);
        timer.current = window.setTimeout(
          () => {
            lock.current = false;
            setPhase("pick");
          },
          brief ? 130 : 650,
        );
      }
      play("bamboo", 0.37 + power * 0.47, stroke.dx / 124);
      setPhase("shake");
      if (selection) {
        fall();
        return;
      }
      // A tap or the keyboard supplies a short alternating gesture.
      if (brief) {
        rhythm.forEach((x) => jostle(x, 14));
        fall();
        return;
      }
      const start = performance.now();
      let step = 0;
      function rock(now: number) {
        const elapsed = now - start;
        while (step < rhythm.length && elapsed >= step * 93) {
          const x = rhythm[step++];
          jostle(x, 14);
          play("bamboo", Math.abs(x) / 58, x / 175);
        }
        if (elapsed >= 680) {
          fall();
          return;
        }
        setTilt(Math.sin(elapsed / 29.5) * 9);
        frame.current = requestAnimationFrame(rock);
      }
      frame.current = requestAnimationFrame(rock);
    },
    (stroke, x, y) => {
      if (pickup) return;
      jostle(clamp(x, -50, 50), clamp(y, -50, 50), stroke);
      if (stroke.distance > 8 && Math.hypot(x, y) >= 1)
        play("bamboo", 0.17 + force(stroke) * 0.76, stroke.dx / 135);
    },
    () => {
      reflection.current = resting;
      setPreview(null);
      setLift(resting);
    },
  );
  const drag = gesture.offset && !reduced() ? gesture.offset : tap;
  const thrown = chosen !== null;
  const angle = thrown ? 0 : tilt + clamp(drag.dx / 6, -12, 12);
  const dx = thrown ? 0 : clamp(drag.dx, -46, 46) + tilt * 0.68;
  const dy = thrown ? 0 : clamp(drag.dy, -43, 38) - Math.abs(tilt) * 0.9;
  const finish = lacquer(angle, dx, dy);
  // The lower rim bears the weight on the side the tube tips toward.
  // The lantern's broader shadow stays on the table when the base lifts.
  const lean = angle / 12;
  const edge = Math.abs(lean);
  const rise = Math.max(0, -dy);
  const airborne = rise / 43;
  const gap = `calc(${rise * 0.45}px + ${finish.separation * 0.63}%)`;
  const gripX = pickup ? clamp(drag.dx, -36, 36) : 0;
  const gripY = pickup ? clamp(drag.dy, -80, 18) : 0;
  const lifted = Math.max(0, -gripY / 80);
  const action = pickup ? "拾起竹签" : phase === "fall" ? "竹签落下" : "摇一签";
  const inscription = lotInscription(number);
  const hint =
    phase === "show"
      ? inscription
      : pickup
        ? "拿起掉落的竹签，看看签号"
        : phase !== "ready"
          ? "竹签轻响，静候一签"
          : preview
            ? "松手，亮起的那支就会落下"
            : "按住签筒，左右摇一摇";
  return (
    <section className={styles.stage} aria-label={`${HOST_NAMES.lot}的签筒`} data-phase={phase} onKeyDown={preventRepeat}>
      <div ref={surface} className={styles.surface}>
        <span className={styles.halo} aria-hidden="true" />
        <span
          data-instrument=""
          className={styles.tube}
          data-held={!!gesture.offset}
          style={
            {
              transform: thrown
                ? "translateX(-37%) scale(.83)"
                : `translate(${dx}px,${dy}px) rotate(${angle}deg)`,
              "--beam": finish.beam.toFixed(1) + "%",
              "--exposure": finish.exposure.toFixed(2),
              "--cast-opacity": (0.4 + 0.6 * finish.shadow).toFixed(2),
              "--cast-transform": `rotate(${-angle}deg) translate(${8 * lean + airborne * 4}%, ${gap})
                rotate(${5 * lean}deg) scale(${1 + airborne * 0.12},${1 + airborne * 0.23})`,
              "--contact-opacity": (1 - airborne) ** 2,
              "--contact-transform": `rotate(${-angle * 0.72}deg) translate(${lean * 22}%, ${edge * 30}%)
                scaleX(${1 - edge * 0.38})`,
            } as CSSProperties
          }
        >
          <span className={lotStyles.reflectedRim} />
          <img className={styles.tubeBody} src={tubeSrc} alt="" draggable={false} />
          <span className={preview ? styles.bundle + " " + lotStyles.highlighted : styles.bundle}>
            {lift.map((height, i) => {
              const slip = bambooPose(i, height, angle);
              const lit = preview?.slot === i;
              return (
                <span
                  key={i}
                  className={styles.slip}
                  data-lot-slot={i}
                  data-lit={lit || undefined}
                  style={
                    {
                      visibility: chosen === i ? "hidden" : undefined,
                      left: 15 + slip.pivot + "%",
                      top: slip.top + "%",
                      zIndex: lit ? 101 : slip.order,
                      "--edge": slip.edge.toFixed(1) + "%",
                      "--light": lit ? "1" : slip.light.toFixed(2),
                      transform: `rotate(${slip.angle}deg) translateY(${slip.rise}%) scaleX(${slip.breadth})`,
                    } as CSSProperties
                  }
                >
                  {stickFaces[i]}
                  {lit && <span className={lotStyles.tip} />}
                </span>
              );
            })}
          </span>
          <span className={styles.rimShade} />
          <img className={styles.tubeBody + " " + styles.lip} src={tubeSrc} alt="" draggable={false} />
          <span className={styles.luster + " " + styles.lip} />
          <button
            type="button"
            className={styles.grip + " " + (thrown ? styles.ejection : styles.shaker)}
            aria-label={pickup ? "向上拖动拾签" : "摇动签筒"}
            aria-disabled={phase !== "ready" && !pickup}
            {...gesture.handlers}
            style={
              thrown
                ? ({
                    // The airborne stick starts at exactly its old pivot inside the rim.
                    "--launch": launch.pivot / 0.55 + "%",
                    "--height": (launch.top + 12.75) / 0.55 + "%",
                    "--yaw": launch.angle + "deg",
                    "--width": (launch.breadth * 70) / 55,
                    "--rise": launch.rise + "%",
                    "--arc": -23 - kick * 14 + "%",
                    "--landing": 11 + kick * 12 + "deg",
                    // The cast follows lateral movement, but stays on the wood
                    // and softens as the hand lifts the stick off the table.
                    "--shade-x": gripX + lifted * 12 + "px",
                    "--shade-y": gripY + lifted * 62 + "px",
                    "--shade-opacity": 1 - lifted * 0.84,
                  } as CSSProperties)
                : undefined
            }
          >
            {thrown && (
              <span
                data-omen=""
                data-drawn-slot={chosen}
                aria-hidden="true"
                className={styles.picked}
                style={{
                  transform:
                    pickup && gesture.offset
                      ? `translate(${gripX}px,${gripY}px)`
                      : undefined,
                }}
              >
                {stickFaces[chosen]}
                {phase !== "show" && <span className={lotStyles.tip} />}
                <span className={styles.inscription}>{inscription}</span>
              </span>
            )}
          </button>
        </span>
      </div>
      <div className={styles.controls}>
        <p role="status" className={styles.hint}>
          {hint}
        </p>
        <button
          type="button"
          className={styles.action}
          onClick={gesture.trigger}
          aria-disabled={phase !== "ready" && !pickup}
        >
          {phase === "show" ? "签文将现" : action}
        </button>
      </div>
    </section>
  );
}

const initial: Face[] = ["head", "tail", "head"];
const calm = [0, 0, 0];
const emptyImpacts = [-1, -1, -1];
const headSrc = "/art/pavilion/coin-head.webp";
const tailSrc = "/art/pavilion/coin-tail.webp";
const edgeSrc = "/art/pavilion/coin-edge.webp";
let warming: Promise<unknown> | undefined;

/** Start on choosing Xuanji, never block a toss on network or WASM. The
 * head is also a CSS mask, so request it in the same anonymous CORS mode. */
export function warmCoins() {
  if (typeof window === "undefined") return;
  return (warming ??= Promise.allSettled([
    warmPhysics(),
    ...[headSrc, tailSrc, edgeSrc, "/art/pavilion/jade.webp"].map(async (src) => {
      const image = new Image();
      if (src === headSrc) image.crossOrigin = "anonymous";
      image.decoding = "async";
      image.src = src;
      await image.decode();
    }),
  ]));
}

function Coins({ counter, sound, onCoins, onCoinsCommit }: Pick<Props, "counter" | "sound" | "onCoins" | "onCoinsCommit">) {
  const surface = useRef<HTMLDivElement>(null);
  useApproach(surface, "coins", counter);
  const [faces, setFaces] = useState(initial);
  const [poses, setPoses] = useState<CoinPose[] | null>(null);
  const [landings, setLandings] = useState<CoinPose[] | null>(null);
  const [{ lines, tosses }, setCast] = useState<{ lines: CoinLine[]; tosses: string[] }>({ lines: [], tosses: [] });
  const [lift, setLift] = useState(tap);
  const [ripples, setRipples] = useState(calm);
  const flight = useRef<ReturnType<typeof tossCoins> | null>(null);
  const frame = useRef(0);
  const timer = useRef(0);
  const lock = useRef(false);
  const play = useSound(sound);
  const active = !!poses;
  const complete = lines.length === 6;
  useEffect(() => {
    void warmCoins();
    return () => {
      cancelAnimationFrame(frame.current);
      window.clearTimeout(timer.current);
      flight.current?.dispose();
      flight.current = null;
    };
  }, []);

  const gesture = useGesture(!active && !complete, (stroke) => {
    if (lock.current) return;
    lock.current = true;
    const brief = reduced();
    const hits = [...emptyImpacts];
    const intensity = [...calm];
    const contacts: Contact[] = [];
    const onContact = (hit: Contact) => {
      const { coin, time, power } = hit;
      if (power > 0.19) {
        hits[coin] = time;
        intensity[coin] = power;
      }
      if (sound) contacts.push(hit);
    };
    const motion = (flight.current = tossCoins(stroke, faces, undefined, undefined, {
      turn: lines.length,
      from: landings,
      onContact,
    }));
    if (!brief) play("throw", motion.release.power, motion.release.pan);
    const start = performance.now();
    function advance(now: number) {
      // A fixed physical time step keeps the result independent of refresh rate.
      const t = brief ? 1.55 : clamp((now - start) * 0.00148, 0, 1.55);
      const poses = motion.sample(t);
      if (contacts.length) {
        const tone = coinTimbre(contacts);
        if (tone) play("coin", tone.power, tone.pan, tone);
        contacts.length = 0;
      }
      if (t < 1.55) {
        const carry = (1 - Math.min(1, t / 0.27)) ** 2;
        setLift({
          ...stroke,
          dx: clamp(stroke.dx, -34, 34) * carry,
          dy: clamp(stroke.dy * 0.24, -54, 25) * carry,
        });
        setRipples(hits.map((hit, i) => Math.max(0, 1 - (t - hit) / 0.31) * intensity[i]));
        setPoses(poses);
        frame.current = requestAnimationFrame(advance);
        return;
      }
      motion.dispose();
      flight.current = null;
      const landed = poses.map((p) => p.face);
      const next = [...lines, countLine(landed)];
      // Read the visible order without changing which body starts the next throw.
      const row = [...poses].sort((a, b) => a.x - b.x).map(p => p.face === "head" ? "字" : "背").join("");
      const rows = [...tosses, row];
      setPoses(null);
      setLandings(poses);
      setRipples(calm);
      setLift(tap);
      setFaces(landed);
      setCast({ lines: next, tosses: rows });
      if (next.length === 6) {
        onCoinsCommit?.(next, rows);
        timer.current = window.setTimeout(() => onCoins(next), brief ? 430 : 1150);
      } else lock.current = false;
    }
    advance(start);
  });

  const hint =
    gesture.offset && gesture.offset.distance > 8
      ? force(gesture.offset) > 0.56
        ? "松手高抛"
        : "松手轻掷"
      : castHint(lines, active);
  const drag = gesture.offset && !reduced() ? gesture.offset : tap;
  const dx = active ? lift.dx : clamp(drag.dx, -34, 34);
  const dy = active ? lift.dy : clamp(drag.dy * 0.24, -54, 25);
  return (
    <section
      className={styles.stage}
      aria-label={`${HOST_NAMES.coins}的六爻`}
      onKeyDown={preventRepeat}
      data-phase={complete ? "show" : active ? "toss" : "ready"}
    >
      <div ref={surface} className={styles.surface}>
        <span className={styles.tray} data-instrument="">
          <span className={styles.stone} />
          <BaguaRing size={410} className={styles.bagua} />
          {([0, 3] as const).map((base) => {
            const symbol = seal(lines, base);
            return (
              symbol && (
                <span key={base} className={styles.seal} data-upper={base === 3}>
                  {symbol.name}·{symbol.image}
                </span>
              )
            );
          })}
          <span data-omen="" className={styles.lines}>
            {[0, 1, 2, 3, 4, 5].map((i) => {
              const value = lines[i];
              return (
                <span
                  key={i}
                  className={styles.line}
                  data-filled={!!value}
                  data-yang={value % 2 === 1}
                  data-next={i === lines.length}
                  data-last={i === lines.length - 1}
                >
                  <i />
                  <i />
                  {(value === 6 || value === 9) && <b>{value === 6 ? "×" : "○"}</b>}
                </span>
              );
            })}
          </span>
          <span
            className={styles.coins}
            data-coin-row=""
            style={{
              transform: `translate(${dx}px,${dy}px)`,
            }}
          >
            {faces.map((face, index) => {
              const p = (poses ?? landings)?.[index];
              const x = p?.x ?? (index - 1) * 1.28;
              const y = p?.y ?? 0.055;
              const z = p?.z ?? 0;
              const elevation = clamp(y - 0.055, 0, 3.2);
              const shock = ripples[index];
              const trace = !active && landings ? traceTarget(index, lines.length - 1, x, z) : null;
              const depth = 1 + elevation * 0.085 + z * 0.055;
              const light = coinLight(p, index, face === "head");
              const center = `translateY(${-y * 55}%) scale(${depth})`;
              const wall = (incidence: number) => (0.48 + 0.74 * Math.max(0, incidence)).toFixed(2);
              return (
                <span
                  key={index}
                  className={styles.coin}
                  data-rest={!active}
                  data-face={p?.face ?? face}
                  style={{
                    transform: `translate(-50%, -50%) translate(${x * 93.46}%,${z * 66.87}%)`,
                    zIndex: Math.round(30 + 8 * z + y * 4),
                  }}
                >
                  <span className={styles.contact} style={{ opacity: 0.79 / (1 + 18 * elevation) }} />
                  <span
                    className={styles.shadow}
                    style={{
                      opacity: 0.81 / (1 + elevation * 1.6),
                      transform: `translate(${light.shadowX}%,${light.shadowY}%) matrix(${light.shadow.join(",")},0,0)`,
                    }}
                  />
                  {shock > 0 && (
                    <span
                      className={styles.shock}
                      style={{ opacity: shock, transform: `scale(${1.62 - shock * 0.68})` }}
                    />
                  )}
                  <span
                    className={styles.rim}
                    style={
                      {
                        transform: `${center} rotate(${light.grazing}rad) scaleY(${light.profile})`,
                        zIndex: light.cap < 15 ? 1 : undefined,
                        "--cap": light.cap.toFixed(2) + "%",
                      } as CSSProperties
                    }
                  />
                  <span
                    className={styles.disc}
                    style={
                      {
                        transform: `${center} rotateX(33deg) ${p ? p.rotation : face === "head" ? "rotateX(0)" : "rotateX(180deg)"}`,
                        "--exposure": light.exposure.toFixed(2),
                        "--thickness": (100 * coinThickness).toFixed(2) + "cqw",
                      } as CSSProperties
                    }
                  >
                    <i className={styles.west} style={{ filter: `brightness(${wall(light.wallX)})` }} />
                    <i className={styles.east} style={{ filter: `brightness(${wall(-light.wallX)})` }} />
                    <i className={styles.north} style={{ filter: `brightness(${wall(light.wallZ)})` }} />
                    <i className={styles.south} style={{ filter: `brightness(${wall(-light.wallZ)})` }} />
                    <img
                      className={styles.head}
                      src={headSrc}
                      crossOrigin="anonymous"
                      decoding="async"
                      alt=""
                      draggable={false}
                    />
                    <img className={styles.tail} src={tailSrc} decoding="async" alt="" draggable={false} />
                    <i
                      className={styles.reflection}
                      style={{
                        opacity: light.sheen.toFixed(2),
                        backgroundPosition:
                          (100 - light.highlightX).toFixed(1) + "% " + (100 - light.highlightY).toFixed(1) + "%",
                        transform: `translateZ(${light.side * (coinThickness * 50 + 0.2)}cqw)`,
                      }}
                    />
                  </span>
                  {!active && <span className={styles.face}>{face === "head" ? "字" : "背"}</span>}
                  <button
                    type="button"
                    className={styles.grip + " " + styles.coinGrip}
                    data-coin-grip={index}
                    aria-label={index === 1 ? "向上滑动掷铜钱" : `按住第${index + 1}枚，掷出三枚铜钱`}
                    aria-disabled={active || complete}
                    tabIndex={index === 1 ? 0 : -1}
                    {...gesture.handlers}
                  />
                  {trace && (
                    <span
                      className={styles.trace}
                      style={
                        {
                          "--travel": `translate(${trace.x}%, ${trace.y}%)`,
                        } as CSSProperties
                      }
                    />
                  )}
                </span>
              );
            })}
          </span>
        </span>
      </div>
      <div className={styles.controls}>
        <p className={styles.hint} role="status">
          {hint}
          {!active && !!lines.length && (
            <span className="visually-hidden">从左到右，{tosses.at(-1)?.split("").join("、")}</span>
          )}
        </p>
        <button
          type="button"
          className={styles.action}
          onClick={gesture.trigger}
          aria-disabled={active || complete}
        >
          {complete ? "六爻已成" : active ? "投掷中" : "掷铜钱"}　{active ? lines.length + 1 : lines.length} / 6
        </button>
      </div>
    </section>
  );
}

export function PhysicalRitual(props: Props) {
  return props.method === "lot" ? <Bamboo {...props} /> : <Coins {...props} />;
}
