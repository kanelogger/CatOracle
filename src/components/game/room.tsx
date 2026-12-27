"use client";

import { useEffect, useLayoutEffect, useRef, useState, type PointerEvent } from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { AmbientLight } from "./ambience";
import type { Method } from "@/lib/game";
import { GAME_NAME } from "@/lib/game/identity";
import { portraitCamera } from "./gaze";
import { hosts, order, portraitSrc, type Phase } from "./hosts";
import s from "./room.module.css";

type Props = {
  phase: Phase;
  method: Method;
  paused: boolean;
  enter: () => void;
  choose: (m: Method) => void;
};
const clamp = (n: number, min: number, max: number) => Math.max(min, Math.min(max, n));
// Cats sit at fixed points behind the counter. The wall decoration, hit areas and
// nameplates all move in the same camera space, even after a resize or a swipe.
const stations = [0.221, 0.504, 0.806];
const atCat = (index: number) => (stations[index] - 0.5) * 16;
const heldDirections = ["arrowleft", "arrowright", "arrowup", "arrowdown", "a", "d", "w", "s"];
function distanceToSeat(x: number) {
  return x < -2.18 ? 0 : x > 2.45 ? 2 : 1;
}
type Position = { x: number; z: number };

// Both lamps sit near the sides of the 1672 × 941 hall. Start with its
// full width. Recover the closer framing as the player moves to a seat.
export function hallCamera(w: number, h: number, x: number, z: number) {
  const pan = Math.abs(x) / 4.85;
  const overscan = 0.17 * pan + 0.04 * z * (1 - pan);
  const far = Math.max(w * (1 + overscan), h * (w / h < 1.05 ? 1.21 : 1.48));
  const width = far / (1 - z * 0.31);
  const height = width * 941 / 1672;
  const left = clamp(0.5 * w - (0.5 + x / 16) * width, w - width, 0);
  const top = 0.45 * h - height * 0.445;
  // The tray ends at y=792. Give the names room on the counter edge
  // below it, without cutting off the moon to force a fit. On closer
  // views the names move to the embroidered chest, above the paws.
  const desktop = w >= 790 && h > 620 && w / h > 1.05;
  const nameHeight = Math.ceil(4 + 1.2 * clamp(w * 0.017, 18, 26));
  const shelf = top + height * 0.846;
  const shift = desktop ? Math.max(0, shelf + nameHeight + 8 + 44 - 0.955 * h) : 0;
  const lift = Math.min(shift, 0.045 * h);
  return { width, height, left, top: top - lift, shelf: desktop && lift === shift };
}

// Keep the wall's layout fixed during the hand-off. Measure the portrait's
// actual cover crop before the first paint and when the crop changes.
function framePortrait(room: HTMLElement, method: Method) {
  const wall = room.querySelector<HTMLElement>("[data-wall]")!;
  const plate = room.querySelector<HTMLElement>("[data-portrait]")!;
  function align() {
    const style = getComputedStyle(plate);
    const width = parseFloat(style.width), height = parseFloat(style.height);
    const cover = Math.max(width / 1672, height / 941);
    const { left, top, scale } = portraitCamera(method, {
      left: (width - 1672 * cover) * parseFloat(style.backgroundPositionX) / 100,
      top: plate.offsetTop + (height - 941 * cover) * parseFloat(style.backgroundPositionY) / 100,
      scale: cover,
    });
    const wallWidth = parseFloat(wall.style.width) || width;
    if (wallWidth && cover)
      wall.style.setProperty("--portrait-view", `translate3d(${left}px, ${top}px, 0) scale(${1672 * scale / wallWidth})`);
  }
  align();
  const observer = new ResizeObserver(align);
  observer.observe(plate);
  return () => {
    observer.disconnect();
    wall.style.removeProperty("--portrait-view");
  };
}

function startMotion(
  container: HTMLDivElement,
  get: () => Props,
  update: (seat: number) => void,
  onWalk: () => void,
  target: Position,
) {
  const wall = container.querySelector<HTMLDivElement>("[data-wall]")!;
  const motion = matchMedia("(prefers-reduced-motion: reduce)");
  const keys = new Set<string>();
  const dims = { w: container.clientWidth, h: container.clientHeight };
  let frame = 0,
    last = 0,
    x = 0,
    z = 0,
    nearest = 1,
    prevPhase = get().phase;
  const active = () => !get().paused && !document.hidden;
  function wake() {
    if (!frame && active()) frame = requestAnimationFrame(draw);
  }
  function reset() {
    cancelAnimationFrame(frame);
    frame = 0;
    keys.clear();
    last = 0;
    wake();
  }
  function down(e: KeyboardEvent) {
    if (get().phase !== "hall" || !active() || e.isComposing || e.altKey || e.metaKey || e.ctrlKey) return;
    const k = e.key.toLowerCase();
    if (heldDirections.includes(k)) {
      e.preventDefault();
      // After walking away from a tabbed cat, Enter and Space should follow the
      // current introduction. Leave non-game controls (music etc.) alone.
      if (e.target instanceof HTMLButtonElement && e.target.closest("[data-wall], [data-seat]")) {
        container.querySelector<HTMLButtonElement>("[data-meet]")?.focus({ preventScroll: true });
      }
      onWalk();
      keys.add(k);
      wake();
    } else if (!e.repeat && (k === "e" || (k === "enter" && !(e.target instanceof HTMLButtonElement)))) {
      const seat = container.querySelector<HTMLElement>("[data-seat]")?.dataset.seat;
      e.preventDefault();
      get().choose(order[seat === undefined ? nearest : Number(seat)]);
    }
  }
  function up(e: KeyboardEvent) {
    keys.delete(e.key.toLowerCase());
  }
  function draw(now: number) {
    frame = 0;
    if (!active()) return;
    const { phase, method } = get(),
      { w, h } = dims;
    if (!w || !h) return;
    const dt = last ? Math.min(0.05, (now - last) / 1000) : 1 / 60;
    last = now;
    const mobile = w / h < 1.05;
    if (prevPhase !== phase) {
      keys.clear();
      if (phase === "hall") {
        target.z = 0;
        if (prevPhase === "gate" || !mobile) target.x = 0;
      }
      if (phase === "ask") {
        target.x = atCat(order.indexOf(method));
        target.z = 1;
      }
      if (phase === "gate") target.x = target.z = 0;
      prevPhase = phase;
    }
    if (phase !== "hall" && phase !== "gate") return;
    if (phase === "hall") {
      const dir = (a: string, b: string) => +(keys.has(a) || keys.has(b));
      target.x = clamp(target.x + dt * 5.4 * (dir("arrowright", "d") - dir("arrowleft", "a")), -4.7, 4.85);
      target.z = clamp(target.z + dt * 1.09 * (dir("arrowup", "w") - dir("arrowdown", "s")), 0, 1);
      const seat = distanceToSeat(target.x);
      if (seat !== nearest) {
        nearest = seat;
        update(seat);
      }
    }
    const approach = (value: number, to: number) =>
      motion.matches || Math.abs(value - to) < 0.001 ? to : value + (to - value) * (1 - Math.exp(-dt * 7));
    x = approach(x, target.x);
    z = approach(z, target.z);
    const { width, height, left, top, shelf } = hallCamera(w, h, x, z);
    wall.toggleAttribute("data-shelf", shelf);
    wall.style.width = width.toFixed(2) + "px";
    wall.style.height = height.toFixed(2) + "px";
    wall.style.setProperty("--hall-view", "translate3d(" + left.toFixed(2) + "px," + top.toFixed(2) + "px,0)");
    if (keys.size || x !== target.x || z !== target.z) wake();
  }
  const observer = new ResizeObserver(([entry]) => {
    dims.w = entry.contentRect.width;
    dims.h = entry.contentRect.height;
    wake();
  });
  observer.observe(container);
  window.addEventListener("keydown", down);
  window.addEventListener("keyup", up);
  window.addEventListener("blur", reset);
  document.addEventListener("visibilitychange", reset);
  motion.addEventListener("change", wake);
  container.addEventListener("wake", wake);
  wake();
  return () => {
    observer.disconnect();
    cancelAnimationFrame(frame);
    window.removeEventListener("keydown", down);
    window.removeEventListener("keyup", up);
    window.removeEventListener("blur", reset);
    document.removeEventListener("visibilitychange", reset);
    motion.removeEventListener("change", wake);
    container.removeEventListener("wake", wake);
  };
}
export function Room(props: Props) {
  const { phase, choose, enter, method } = props;
  const [nearest, setNearest] = useState(1);
  const [hover, setHover] = useState<number | null>(null);
  const surface = useRef<HTMLDivElement>(null),
    current = useRef(props);
  const target = useRef({ x: 0, z: 0 });
  const drag = useRef({ x: 0, y: 0, baseX: 0, baseZ: 0, moved: false });
  useLayoutEffect(() => {
    if (phase === "ask" && !matchMedia("(prefers-reduced-motion: reduce)").matches)
      return framePortrait(surface.current!, method);
  }, [phase, method]);
  useEffect(() => {
    current.current = props;
    surface.current?.dispatchEvent(new Event("wake"));
  });
  useEffect(
    () =>
      startMotion(
        surface.current!,
        () => current.current,
        setNearest,
        () => setHover(null),
        target.current,
      ),
    [],
  );
  useEffect(() => {
    setHover(null);
    drag.current.moved = false;
  }, [phase]);
  const start = (e: PointerEvent) => {
    if (e.button !== 0 || !e.isPrimary) return;
    if (phase !== "hall" && phase !== "gate") return;
    drag.current = {
      x: e.clientX,
      y: e.clientY,
      baseX: target.current.x,
      baseZ: target.current.z,
      moved: false,
    };
  };
  const slide = (e: PointerEvent) => {
    if (!(e.buttons & 1) || !e.isPrimary) return;
    const d = drag.current,
      dx = d.x - e.clientX,
      dy = d.y - e.clientY;
    if (phase === "gate" && Math.hypot(dx, dy) > 42 && !d.moved) {
      d.moved = true;
      enter();
      return;
    }
    if (phase !== "hall" || Math.hypot(dx, dy) < 7) return;
    d.moved = true;
    setHover(null);
    surface.current?.dispatchEvent(new Event("wake"));
    target.current.x = clamp(d.baseX + (dx / Math.max(290, innerWidth)) * 14, -4.7, 4.85);
    target.current.z = clamp(d.baseZ + (dy / innerHeight) * 2, 0, 1);
  };
  function selectSeat(i: number) {
    if (!drag.current.moved) choose(order[i]);
  }
  const highlighted = hover ?? nearest;
  const host = hosts[order[highlighted]];
  const [litRoom, setLitRoom] = useState<Method | null>(null);
  const lookAt = phase === "hall" ? order[highlighted] : phase === "ask" ? method : null;
  useEffect(() => {
    if (!lookAt) return;
    // The hall stays in view while the close-up is in transit. A quick change
    // of speaker must not play a stale scene when its image finishes decoding.
    let live = true;
    const portrait = new Image();
    portrait.src = portraitSrc(lookAt);
    void portrait
      .decode()
      .then(() => {
        if (live) setLitRoom(lookAt);
      })
      .catch(() => {
        if (live && portrait.naturalWidth) setLitRoom(lookAt);
      });
    return () => {
      live = false;
    };
  }, [lookAt]);
  function focusSeat(i: number) {
    target.current.x = atCat(i);
    target.current.z = 0;
    setHover(i);
    surface.current?.dispatchEvent(new Event("wake"));
  }
  return (
    <div className={s.room} ref={surface} data-phase={phase} data-method={method} data-lit={litRoom === method}>
      <div className={s.terrace} onPointerDown={start} onPointerMove={slide}>
        <div className={s.passage}>
          <div className={s.wall} data-wall="">
            <div className={s.shade} />
            <AmbientLight kind="hall" active={!props.paused && phase === "hall"} seat={highlighted} />
            {phase === "hall" &&
              order.map((key, i) => (
                <button
                  key={key}
                  style={{ left: stations[i] * 100 + "%" }}
                  className={s.hotspot}
                  aria-label={hosts[key].name + " · " + hosts[key].art}
                  onClick={(e) => {
                    if (e.detail === 0) choose(key);
                    else selectSeat(i);
                  }}
                  onFocus={(e) => {
                    if (e.currentTarget.matches(":focus-visible")) focusSeat(i);
                  }}
                  onPointerMove={(e) => {
                    if (e.pointerType === "mouse" && !e.buttons) setHover(i);
                  }}
                  data-on={highlighted === i}
                >
                  <span className={s.catName}>
                    <b>{hosts[key].name}</b>
                    <small>{hosts[key].art}</small>
                  </span>
                </button>
              ))}
          </div>
        </div>
      </div>
      <div className={s.gate} aria-hidden="true">
        <div className={s.frame}>
          <div className={s.opening}>
            <div className={s.left} />
            <div className={s.right}><i className={s.twig} /></div>
          </div>
          <i className={s.twig} />
          <AmbientLight kind="gate" active={!props.paused && phase === "gate"} />
        </div>
        <div className={s.gateLight} />
      </div>
      {(phase === "ask" || phase === "ritual") && (
        <div
          className={s.parlor}
          data-portrait={method}
          aria-hidden="true"
          style={{ backgroundImage: `url("${portraitSrc(method)}")` }}
        >
          <AmbientLight kind={method} active={!props.paused && phase === "ask"} />
        </div>
      )}
      <div className={s.table} data-play-surface="" />

      <div className={s.motes} aria-hidden="true">
        {Array.from({ length: 36 }, (_, i) => (
          <i
            key={i}
            style={{
              left: ((i * 37.83) % 99) + "%",
              top: ((i * 73.9) % 100) + "%",
              animationDelay: -((i * 4.13) % 12) + "s",
              animationDuration: 6 + (i % 7) + "s",
            }}
          />
        ))}
      </div>
      {phase === "gate" && (
        <>
          <small className={s.notice}>开源项目 · 核心玩法纯前端 · 仅供娱乐 · 非营利</small>
          <div className={s.sign} aria-hidden="true">
            <svg viewBox="0 0 260 26" fill="none" stroke="currentColor" aria-hidden="true">
              <path d="M0 13H66m128 0h66M70 13l3-3 3 3-3 3zM184 13l3-3 3 3-3 3z" />
              <circle cx="130" cy="13" r="10" />
              <circle cx="130" cy="13" r="6.5" fill="currentColor" />
              <path
                d="M111 6a7.3 7.3 0 1 0 0 14 9.8 9.8 0 0 1 0-14M149 6a7.3 7.3 0 1 1 0 14 9.8 9.8 0 0 0 0-14"
                fill="currentColor"
              />
              <circle cx="88" cy="13" r="1" />
              <circle cx="172" cy="13" r="1" />
            </svg>
            <span className={s.title} data-gate-title="">{GAME_NAME}</span>
          </div>
          <div className={s.handlePlane}>
            <button
              type="button"
              className={s.handles}
              aria-label={`推门进入${GAME_NAME}`}
              data-paused={props.paused}
              onPointerDown={start}
              onPointerMove={slide}
              onClick={enter}
            >
              <span className={s.handleGlow} aria-hidden="true" />
              <span className={s.handleGlow} aria-hidden="true" />
            </button>
          </div>
        </>
      )}
      {phase === "hall" && (
        <div className={s.dialogue} data-seat={highlighted}>
          <div className={s.picks}>
            {order.map((key, i) => (
              <button type="button" key={key} aria-pressed={i === highlighted} onClick={() => focusSeat(i)}>
                {hosts[key].name} · {hosts[key].art}
              </button>
            ))}
          </div>
          <div className={s.words}>
            <button className={s.turn} aria-label="上一位" onClick={() => focusSeat((highlighted + 2) % 3)}>
              <ChevronLeft />
            </button>
            <button
              type="button"
              data-meet=""
              className={s.meet}
              title={`向${host.name}提问`}
              aria-live="polite"
              onClick={() => choose(order[highlighted])}
            >
              <span key={host.name}>{host.intro}</span>
            </button>
            <button className={s.turn} aria-label="下一位" onClick={() => focusSeat((highlighted + 1) % 3)}>
              <ChevronRight />
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
