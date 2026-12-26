"use client";
import { useEffect, useRef } from "react";
import type { Outcome } from "@/lib/game";
import { foley } from "./foley";
import styles from "./pavilion.module.css";

// Local, short-lived impulses only. No independent render loop after they fade.
export function Ripples({ outcome, sound, paused }: { outcome: Outcome; sound: boolean; paused: boolean }) {
  const field = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const el = field.current!;
    if (paused) return;
    const motion = matchMedia("(prefers-reduced-motion: reduce)");
    const active = new Set<Animation>();
    function touch(event: PointerEvent) {
      if (
        !(event.target instanceof Element) ||
        !event.isPrimary ||
        event.button !== 0 ||
        event.target.closest("button,article,header,dialog,input,textarea,[data-omen]")
      )
        return;
      const x = event.clientX,
        y = event.clientY;
      const stars = outcome.method === "tarot";
      // The stills and the animated reflections have the same horizon.
      const visibleHeight = Math.min(941, 1672 * innerHeight / innerWidth);
      const top = (941 - visibleHeight) * .62;
      const shore = ((outcome.method === "lot" ? 650 : 941 * .636) - top) / visibleHeight;
      const depth = Math.max(0, (y / innerHeight - shore) / (1 - shore));
      const water = !stars && depth > 0;
      if (sound) foley(water ? "ripple" : "resonance", water ? .38 : .19, (x / innerWidth) * 2 - 1);
      if (motion.matches || active.size > 32) return;
      const count = water ? 3 : stars ? 7 : 5;
      for (let j = 0; j < count; j++) {
        const particle = document.createElement("i");
        particle.className = water ? styles.ring : stars ? styles.spark : styles.speck;
        particle.style.left = x + "px";
        particle.style.top = y + "px";
        el.appendChild(particle);
        const angle = j * 2.4;
        const radius = 28 + 7 * j;
        const dx = Math.cos(angle) * radius;
        const dy = Math.sin(angle) * radius - (stars ? 0 : 40);
        const end = water
          ? `scale(${1 + depth * 1.75},${.38 + depth * 1.98})`
          : `translate(${dx}px,${dy}px) scale(.15)`;
        const effect = particle.animate(
          [
            { opacity: 0, transform: "scale(.15)" },
            { opacity: .88 - j * .062, offset: .16 },
            { opacity: 0, transform: end },
          ],
          { duration: water ? 1250 : 870, delay: j * (water ? 125 : 11), easing: "cubic-bezier(.23,.65,.49,1)" },
        );
        active.add(effect);
        effect.onfinish = () => {
          active.delete(effect);
          particle.remove();
        };
      }
    }
    window.addEventListener("pointerdown", touch);
    return () => {
      window.removeEventListener("pointerdown", touch);
      active.forEach((a) => a.cancel());
      el.replaceChildren();
    };
  }, [outcome, sound, paused]);
  return <div className={styles.ripples} ref={field} aria-hidden="true" />;
}
