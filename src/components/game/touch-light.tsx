"use client";
import { useEffect, useRef } from "react";
import s from "./pavilion.module.css";

/** A glint at the actual point of contact. No pointer tracking outside the playfield. */
export function TouchLight() {
  const spot = useRef<HTMLSpanElement>(null);
  useEffect(() => {
    const el = spot.current!;
    const stage = el.parentElement!;
    let pointer: number | null = null;
    function move(e: PointerEvent) {
      if (e.pointerId !== pointer) return;
      el.style.transform = "translate3d(" + e.clientX + "px," + e.clientY + "px,0)";
    }
    function press(e: PointerEvent) {
      if (!e.isPrimary || e.button !== 0 || !(e.target instanceof Element)) return;
      if (!e.target.closest("[data-tarot-slot], [data-phase] button[aria-label]")) return;
      pointer = e.pointerId;
      move(e);
      el.dataset.active = "true";
    }
    function clear() {
      pointer = null;
      el.dataset.active = "false";
    }
    function release(e: PointerEvent) {
      if (e.pointerId === pointer) clear();
    }
    stage.addEventListener("pointerdown", press);
    window.addEventListener("pointermove", move);
    window.addEventListener("pointerup", release);
    window.addEventListener("pointercancel", release);
    window.addEventListener("blur", clear);
    return () => {
      stage.removeEventListener("pointerdown", press);
      window.removeEventListener("pointermove", move);
      window.removeEventListener("pointerup", release);
      window.removeEventListener("pointercancel", release);
      window.removeEventListener("blur", clear);
    };
  }, []);
  return <span ref={spot} className={s.contact} aria-hidden="true" />;
}
