"use client";

import { useEffect, useRef, useState, type CSSProperties } from "react";
import { PawPrint } from "lucide-react";
import { CARD_BACK_SRC } from "../art";
import { projection, tables } from "./card-camera";
import { eyeBounds, watchGaze } from "./gaze";
import { hosts, order, portraitSrc } from "./hosts";
import { lick, muzzle } from "./muzzle";
import { blinkSteps as steps, eyelid, lidBounds, portraits } from "./eyelids";
import { pins, primePendant, swing } from "./pendant";
import { animateCall } from "./call";
import { bounds, mouths, strokes } from "./rig-motion";
import { portraitMotion, type PortraitLayers } from "./portrait-motion";
import { reflectedLight, sources } from "./portrait-light";
import s from "./ambience.module.css";

type Kind = "gate" | "hall" | "lot" | "coins" | "tarot";
type Parlor = Exclude<Kind, "gate" | "hall">;
type Props = { kind: Kind; active?: boolean; seat?: number };

// Measurements in the original WebP coordinate system; no layout reads per frame.
function box(x: number, y: number, width: number, height = width): CSSProperties {
  return {
    left: ((x - width / 2) / 1672) * 100 + "%",
    top: ((y - height / 2) / 941) * 100 + "%",
    width: (width / 1672) * 100 + "%",
    height: (height / 941) * 100 + "%",
  };
}

function glow(x: number, y: number, width: number, height: number, color: string, period: number) {
  return (
    <i
      className={s.glow}
      style={{
        ...box(x, y, width, height),
        color,
        animationDuration: period + "s",
        animationDelay: -(x % 5) + "s",
      }}
    />
  );
}

// A curl rising from a point source. Two thin, soft-edged plumes dissipate on
// separate cycles. Only the small SVG moves; no turbulence filter on the room.
function incense(x: number, y: number, width: number, height: number, warm = false) {
  return (
    <div
      className={s.plume}
      style={{ ...box(x, y - height / 2, width, height), color: warm ? "#fff1d4" : "#def0ff" }}
    >
      {[0, 1].map((i) => (
        <svg key={i} viewBox="0 0 100 200" preserveAspectRatio="none" fill="currentColor" aria-hidden="true">
          <path
            opacity=".17"
            d="M51 200 C56 165 13 168 35 129 S87 108 68 72 Q35 42 53 5 C49 45 85 40 83 85 S9 135 46 175 Q55 187 51 200Z"
          />
          <path
            opacity=".12"
            d="M50 200 C42 177 19 151 45 126 S66 84 50 68 Q31 50 40 16 C41 50 55 50 65 70 S71 118 46 134 S41 169 50 200Z"
          />
        </svg>
      ))}
    </div>
  );
}

// Catchlights are anchored on the existing bright pixels of each iris.
function catchlights(x: number, y: number, rightX: number, rightY: number, seat?: number) {
  const size = seat === undefined ? 13 : 10;
  return (
    <div className={s.eyes} data-cat={seat}>
      <i style={box(x, y, size)} />
      <i style={box(rightX, rightY, size)} />
    </div>
  );
}

const sweep = (-100 * steps) / (steps + 1);

// Bounds of the actual objects on each counter, in portrait coordinates.
function counterBox(x: number, y: number, width: number, height: number) {
  // Keep a minimum-size touch target centred on a thin strip of coins.
  return { ...box(x, y, width, height), top: (y / 941) * 100 + "%", transform: "translateY(-50%)" };
}
const counters = {
  lot: counterBox(401, 712, 177, 285),
  coins: counterBox(510, 799, 329, 94),
  tarot: counterBox(587, 838, 433, 118),
};

// The same cover crop is used for the visible portrait and both touch areas.
export function ParlorTargets({
  kind,
  name,
  hint,
  written,
  begin,
  onPet,
}: {
  kind: Parlor;
  name: string;
  hint: boolean;
  written: boolean;
  begin: () => void;
  onPet: () => void;
}) {
  const [left, right] = portraits[kind][0];
  const x = (left[0] + right[0] + right[1]) / 2;
  return (
    <div className={s.target} data-light={kind}>
      <div className={s.plane}>
        <button
          type="button"
          data-pet=""
          aria-label={`摸摸${name}，换两个示例问题`}
          style={box(x, left[2][0] + 20, 358, 340)}
          onFocus={(e) => {
            if (e.currentTarget.matches(":focus-visible"))
              e.currentTarget.closest("[data-light]")?.parentElement?.scrollTo(0, 0);
          }}
          onClick={onPet}
        >
          <span data-hint={hint}>
            <PawPrint aria-hidden="true" size={17} strokeWidth={1.6} />
            <b>摸头换题</b>
          </span>
        </button>
        <button
          type="button"
          className={s.object}
          data-counter={kind}
          data-ready={written}
          aria-label={written ? `从桌上${hosts[kind].begin}` : `写下要问${name}的问题`}
          style={counters[kind]}
          onClick={begin}
        >
          <span>{written ? hosts[kind].begin : "自由提问"}</span>
        </button>
      </div>
    </div>
  );
}

function Blink({ kind, seat, speaker }: { kind: Exclude<Kind, "gate">; seat: number; speaker?: number }) {
  const pair = portraits[kind][seat];
  const light = sources[kind][seat];
  const x = Math.round((pair[0][0] + pair[1][0] + pair[1][1]) / 2);
  const y = pair[0][2][0] + 80;
  const holder = useRef<HTMLDivElement>(null);
  const gaze = useRef<HTMLCanvasElement>(null);
  const method = kind === "hall" ? order[seat] : kind;
  const [bx, by, bw, bh] = bounds[method];
  const patch = eyeBounds(method, kind === "hall");
  const pin = kind === "coins" ? pins.coins : null;
  const glance = useRef<ReturnType<typeof watchGaze>>(undefined);
  const currentSpeaker = useRef(speaker);
  useEffect(() => {
    currentSpeaker.current = speaker;
    if (speaker !== undefined) glance.current?.speaker(speaker);
  }, [speaker]);
  useEffect(() => {
    if (!holder.current || !pair) return;
    const el = holder.current;
    const eyes = Array.from(el.querySelectorAll<HTMLCanvasElement>("i canvas"));
    const reflection = el.querySelector<HTMLCanvasElement>("[data-reflection]")!;
    const contact = el.querySelector<HTMLElement>("[data-catch]");
    const mouth = el.querySelector<HTMLCanvasElement>("[data-muzzle]");
    const pendant = el.querySelector<HTMLCanvasElement>("[data-pendant]");
    let stopReaction: (() => void) | undefined;
    let body: ReturnType<typeof portraitMotion>;
    let stopCall: (() => void) | undefined;
    let lastReaction = -Infinity;
    let ready = false,
      last = -Infinity,
      timeout = 0;
    const image = new Image();
    const sheet = kind === "hall" ? null : new Image();
    let live = true;
    let local = kind === "hall";
    let material: PortraitLayers["material"] | undefined;
    let lit = false;
    const loadedSheet = () => sheet?.complete && sheet.naturalWidth > 0 ? sheet : undefined;
    function paint(canvas: HTMLCanvasElement, plate: NonNullable<PortraitLayers["reflection"]>) {
      const ctx = canvas.getContext("2d");
      if (!ctx) return;
      const pixels = plate instanceof ImageData ? plate : new ImageData(plate.data, plate.width);
      canvas.width = pixels.width;
      canvas.height = pixels.height;
      ctx.putImageData(pixels, 0, 0);
    }
    function onLayers(layers: PortraitLayers) {
      if (!live || !el.isConnected) return;
      if (layers.pendant) primePendant(image, new ImageData(layers.pendant.data, layers.pendant.width));
      if (layers.reflection && !lit) {
        paint(reflection, layers.reflection);
        lit = true;
      }
      // A transferred sheet can beat the photo or arrive during a blink.
      // Keep both original canvas elements and their animation timelines.
      if (!layers.lids || material === method || material === layers.material) return;
      layers.lids.forEach((plate, i) => {
        paint(eyes[i], plate);
        eyes[i].dataset.material = layers.material;
      });
      material = layers.material;
    }
    function localLids(fur?: HTMLImageElement) {
      if (material === method || (material && !fur)) return;
      const scratch = document.createElement("canvas");
      try {
        const lids = pair.map((lid, index) =>
          eyelid(scratch, fur ?? image, lid, fur ? { method, index } : undefined),
        );
        onLayers({ lids, material: fur ? method : "local" });
      } catch {
        // A broken material must not replace the open eyes with an opaque crop.
        if (fur) localLids();
      }
    }
    function fallback(part: "photo" | "sheet") {
      if (!live || !el.isConnected) return;
      localLids(loadedSheet());
      if (part === "sheet") return;
      local = true;
      if (lit) return;
      try {
        const mask = reflectedLight(document.createElement("canvas"), image, x, y, light);
        onLayers({ reflection: mask, material: "local" });
      } catch {
        // Keep the original portrait if canvas readback is unavailable.
      }
    }
    if (sheet) {
      sheet.onload = () => {
        if (!live || !ready) return;
        if (local) localLids(sheet);
        else void body?.texture(sheet);
      };
      sheet.src = "/art/pavilion/" + method + "-lids.webp";
    }
    function blink(pet = false) {
      if (!ready || (!pet && performance.now() - last < 1300)) return;
      last = performance.now();
      const stroke = pet && kind !== "hall" ? strokes[kind] : null;
      for (const eye of eyes) {
        if (pet) eye.getAnimations().forEach((animation) => animation.cancel());
        eye.animate(
          [
            { transform: "translateX(0)", easing: "steps(" + steps + ")" },
            { transform: "translateX(" + sweep + "%)", offset: stroke?.close ?? 0.33 },
            {
              transform: "translateX(" + sweep + "%)",
              offset: stroke?.open ?? 0.46,
              easing: "steps(" + steps + ")",
            },
            { transform: "translateX(0)" },
          ],
          { duration: stroke?.blink ?? 465 + seat * 28, delay: stroke?.delay ?? 0 },
        );
      }
      contact?.animate([{ opacity: 0 }, { opacity: 0.44, offset: 0.3 }, { opacity: 0 }], {
        duration: 920,
        delay: 330,
      });
      clearTimeout(timeout);
      timeout = window.setTimeout(blink, 7200 + Math.random() * 5300);
    }
    function wake(event: MouseEvent) {
      if (!(event.target instanceof Element && event.target.closest("[data-pet]"))) return;
      const head = event.target.closest("[data-pet]")!.getBoundingClientRect();
      const direction = event.detail && event.clientX < head.left + head.width / 2 ? 1 : -1;
      // The cat leans into the touch. The suspended charm initially trails it.
      body?.pet(-direction);
      blink(true);
      if (ready && performance.now() - lastReaction > 2350) {
        lastReaction = performance.now();
        stopReaction?.();
        if (mouth && kind === "lot") stopReaction = lick(mouth);
        else if (pendant && kind === "coins") {
          stopReaction = swing(pendant, image, direction);
        }
      }
    }
    let prepare = 0;
    const load = async () => {
      if (image.naturalWidth !== 1672 || image.naturalHeight !== 941) return;
      // Decoding during the first synchronous readback can block a camera cut.
      try {
        await image.decode();
      } catch {
        if (!image.complete || !image.naturalWidth) return;
      }
      if (!live || !el.isConnected || !el.animate) return;
      if (mouth && kind !== "hall") {
        body = portraitMotion(el, image, kind, { x, y, sheet: loadedSheet(), onLayers, fallback });
        stopCall = animateCall(
          mouth, kind,
          () => { if (kind === "lot") stopReaction?.(); },
          (open) => body?.speak(open),
        );
      }
      if (!body) {
        const panel = el.querySelector<HTMLCanvasElement>("[data-body]");
        if (panel) panel.dataset.body = "fallback";
        fallback("photo");
      }
      // With a slow connection, wait for the actual face before showing eyes.
      if (gaze.current) {
        glance.current = watchGaze(gaze.current, method, pair, kind === "hall" ? seat : undefined);
        if (currentSpeaker.current !== undefined) glance.current?.speaker(currentSpeaker.current);
      }
      ready = true;
      timeout = window.setTimeout(blink, kind === "hall" ? [2850, 1320, 4730][seat] : 1240);
    };
    // The central cat is revealed first. Stagger the two sides behind the
    // moving door instead of sampling all three sets of eyelids at once.
    image.onload = () => {
      if (kind === "hall") prepare = window.setTimeout(load, [146, 64, 225][seat]);
      else void load();
    };
    image.src = portraitSrc(kind);
    if (kind !== "hall") document.addEventListener("click", wake);
    return () => {
      live = false;
      clearTimeout(prepare);
      clearTimeout(timeout);
      image.onload = null;
      if (sheet) sheet.onload = null;
      body?.stop();
      stopReaction?.();
      stopCall?.();
      glance.current?.stop();
      glance.current = undefined;
      el.getAnimations({ subtree: true }).forEach((animation) => animation.cancel());
      document.removeEventListener("click", wake);
    };
  }, [kind, method, pair, seat, x, y, light]);
  const glint =
    kind === "hall"
      ? [
          [371, 632],
          [849, 594],
          [1361, 550],
        ][seat]
      : kind === "lot"
        ? [423, 704]
        : kind === "coins"
          ? [473, 592]
          : [508, 542];
  return (
    <div className={s.lids} ref={holder} data-eyes={seat}>
      {kind !== "hall" && (
        <canvas data-body="loading" style={{ position: "absolute", ...box(bx + bw / 2, by + bh / 2, bw, bh) }} />
      )}
      <span className={s.reflection} data-reflection-plane="" style={box(x, y, 480)}>
        <canvas
          data-reflection=""
          style={{ animationDuration: light[2] + "s", animationDelay: -(light[0] % 5) + "s" }}
        />
      </span>
      {glint && <i className={s.charm} data-catch="" style={box(glint[0], glint[1], 58)} />}
      {pin && (
        <canvas
          data-pendant={kind}
          width={280}
          height={208}
          style={{ position: "absolute", ...box(pin.x, pin.y + 47, 140, 104) }}
        />
      )}
      {kind !== "hall" && (
        <canvas
          data-muzzle={kind}
          className={s.muzzle}
          width={muzzle.width * 2}
          height={muzzle.height * 2}
          style={
            kind === "lot"
              ? box(muzzle.x, muzzle.y, muzzle.width, muzzle.height)
              : box(mouths[kind].x, mouths[kind].y + 9, muzzle.width, muzzle.height)
          }
        />
      )}
      <canvas
        data-gaze={method}
        ref={gaze}
        style={{
          position: "absolute",
          ...box(patch.left + patch.width / 2, patch.top + patch.height / 2, patch.width, patch.height),
        }}
      />
      {pair.map((lid) => {
        const { x, y, width, height: h } = lidBounds(lid);
        return (
          <i key={x} data-lid="" style={box(x + width / 2, y + h / 2, width, h)}>
            <canvas style={{ width: (steps + 1) * 100 + "%" }} />
          </i>
        );
      })}
    </div>
  );
}

function lights(kind: Kind) {
  switch (kind) {
    case "gate":
      return (
        <>
          {glow(190, 200, 275, 234, "#ffbf5380", 3.7)}
          {glow(1524, 203, 264, 260, "#ffb44388", 4.3)}
          {glow(840, 888, 202, 40, "#ffe39091", 4.9)}
          {glow(105, 43, 132, 132, "#92e4f568", 8.4)}
        </>
      );
    case "hall":
      return (
        <>
          {incense(99, 378, 84, 157)}
          {glow(36, 553, 137, 197, "#ffbb4ca1", 1.72)}
          {glow(120, 763, 208, 40, "#ffad3c55", 1.72)}
          {glow(1629, 406, 221, 260, "#ffbf5868", 3.9)}
          {glow(932, 90, 212, 192, "#cbf2ff38", 7.9)}
          {catchlights(338, 345, 421, 352, 0)}
          {catchlights(805, 355, 882, 355, 1)}
          {catchlights(1315, 378, 1388, 378, 2)}
        </>
      );
    case "lot":
      return (
        <>
          {glow(216, 150, 296, 171, "#ffbd4c8e", 2.7)}
          {glow(40, 632, 164, 138, "#ffb63197", 1.87)}
          {glow(935, 700, 114, 201, "#ffb34369", 3.9)}
          {incense(825, 712, 113, 188, true)}
          {catchlights(473, 278, 581, 310)}
        </>
      );
    case "coins":
      return (
        <>
          {glow(79, 749, 185, 133, "#ffbd5c99", 1.73)}
          {glow(960, 301, 91, 42, "#ffb95c70", 4.2)}
          {incense(140, 543, 158, 284)}
          <i className={s.fog} style={box(750, 311, 342, 76)} />
          {catchlights(406, 269, 514, 268)}
        </>
      );
    case "tarot":
      return (
        <>
          {glow(246, 752, 161, 150, "#b6beffb8", 5.45)}
          {glow(242, 791, 116, 60, "#ffe5aa84", 3.15)}
          {[
            [874, 79],
            [949, 33],
            [1009, 75],
            [1059, 21],
            [321, 916],
          ].map(([x, y], i) => (
            <i key={x} className={s.star} style={{ ...box(x, y, 30), animationDelay: -i * 1.24 + "s" }} />
          ))}
          {catchlights(443, 310, 542, 309)}
        </>
      );
  }
}

function TableCards({ kind }: { kind: keyof typeof tables }) {
  const {
    bounds: [x, y, width, height],
    faces,
  } = tables[kind];
  return (
    <svg
      className={s.cards}
      data-table-cards={kind}
      style={box(x + width / 2, y + height / 2, width, height)}
      viewBox={`0 0 ${width} ${height}`}
      preserveAspectRatio="none"
    >
      <foreignObject width={width} height={height}>
        {faces.map((corners, index) => (
          <div
            key={index}
            className={s.face}
            style={{ transform: "matrix3d(" + projection(corners, 144).join(",") + ")", backgroundImage: "url(" + CARD_BACK_SRC + ")" }}
          />
        ))}
      </foreignObject>
    </svg>
  );
}

export function AmbientLight({ kind, seat, active = true }: Props) {
  const [visible, setVisible] = useState(false);
  useEffect(() => {
    if (!active) return;
    const motion = matchMedia("(prefers-reduced-motion: reduce)");
    const check = () => setVisible(!document.hidden && !motion.matches);
    check();
    document.addEventListener("visibilitychange", check);
    motion.addEventListener("change", check);
    return () => {
      document.removeEventListener("visibilitychange", check);
      motion.removeEventListener("change", check);
    };
  }, [active]);
  const animate = active && visible;
  const cards = kind === "hall" || kind === "tarot";
  if (!animate && !cards) return null;
  return (
    <div aria-hidden="true" className={s.bounds} data-light={kind} data-seat-light={seat}>
      <div className={s.plane}>
        {cards && <TableCards kind={kind} />}
        {animate && lights(kind)}
        {animate &&
          kind !== "gate" &&
          portraits[kind].map((_, i) => <Blink kind={kind} key={i} seat={i} speaker={seat} />)}
        {animate && kind === "tarot" && glow(678, 161, 69, 76, "#ffc96752", 4.4)}
      </div>
    </div>
  );
}
