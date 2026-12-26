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
        event.target.closest("button,article,header,dialog,input,textarea")
      )
        return;
      const x = event.clientX,
        y = event.clientY;
      if (sound) foley("ripple", 0.38, (x / innerWidth) * 2 - 1);
      if (motion.matches || active.size > 32) return;
      const water = y > innerHeight * 0.56;
      const count = water ? 3 : 9;
      for (let j = 0; j < count; j++) {
        const particle = document.createElement("i");
        particle.className = water ? styles.ring : styles.speck;
        particle.style.left = x + "px";
        particle.style.top = y + "px";
        el.appendChild(particle);
        const angle = (j * 2 * Math.PI) / count;
        const end = water
          ? "scale(2.65)"
          : "translate(" + Math.cos(angle) * 68 + "px," + (Math.sin(angle) * 68 - 24) + "px) scale(.15)";
        const effect = particle.animate(
          [
            { opacity: 0, transform: "scale(.15)" },
            { opacity: 0.86, offset: 0.16 },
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
