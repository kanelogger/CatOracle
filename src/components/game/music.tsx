"use client";
import { useEffect, useRef, useState } from "react";
import { Music2 } from "lucide-react";
import type { Phase } from "./hosts";
import { listenForCoin } from "./foley";
import styles from "./pavilion.module.css";

/** Relative gain, independent of the current scene's fade. The first few
 * milliseconds cover the metal transient. Closely spaced impacts share a
 * floor (at most 5 dB down) instead of multiplying the attenuation. */
export function coinEnvelope() {
  const attack = 16, holdUntil = 95, release = 230;
  let at = -Infinity, start = 1, floor = 1;
  function gain(now: number) {
    const elapsed = now - at;
    if (elapsed < attack) return start + (floor - start) * (elapsed / attack);
    if (elapsed < holdUntil) return floor;
    if (elapsed >= holdUntil + release) return 1;
    const t = (elapsed - holdUntil) / release;
    return floor + (1 - floor) * t * t * (3 - 2 * t);
  }
  function hit(now: number, power: number) {
    const previous = gain(now);
    if (power === 0) {
      at = now - holdUntil;
      floor = previous;
      return;
    }
    at = now;
    floor = Math.min(previous, 0.72 - 0.155 * power);
    start = Math.min(previous, floor + 0.4 * (1 - floor));
  }
  return { gain, hit };
}

/** One continuous theme. Create the media element inside a real click, never on page load. */
export function Music({ phase, paused }: { phase: Phase; paused: boolean }) {
  const [on, setOn] = useState(false);
  const [failed, setFailed] = useState(false);
  const player = useRef<HTMLAudioElement | null>(null);
  useEffect(
    () => () => {
      player.current?.pause();
      player.current = null;
    },
    [],
  );
  useEffect(() => {
    const track = player.current;
    if (!on || !track) return;
    const initial = track.volume;
    const target = paused ? 0.18 : phase === "ritual" ? 0.27 : phase === "gate" ? 0.52 : 0.39;
    const started = performance.now();
    let dip = coinEnvelope();
    let frame = 0;
    // A single writer avoids racing the scene transition against a strike.
    const mix = () => {
      const now = performance.now();
      const progress = Math.min(1, (now - started) / 560);
      const gain = dip.gain(now);
      track.volume = (initial + (target - initial) * progress) * gain;
      if (progress < 1 || gain < 1) frame = requestAnimationFrame(mix);
    };
    const stop = phase === "ritual" && !paused
      ? listenForCoin((power) => {
          if (track.paused || document.hidden) return;
          dip.hit(performance.now(), power);
          cancelAnimationFrame(frame);
          mix();
        })
      : undefined;
    const visibility = () => {
      cancelAnimationFrame(frame);
      if (document.hidden) {
        dip = coinEnvelope();
        track.pause();
      } else {
        mix();
        void track.play().catch(() => {
          if (player.current === track) setOn(false);
        });
      }
    };
    if (!document.hidden) mix();
    document.addEventListener("visibilitychange", visibility);
    return () => {
      stop?.();
      cancelAnimationFrame(frame);
      document.removeEventListener("visibilitychange", visibility);
    };
  }, [phase, paused, on]);
  function toggle() {
    if (on) {
      player.current?.pause();
      setOn(false);
      return;
    }
    const track = (player.current ??= new Audio("/audio/pavilion/moonlit.mp3"));
    track.loop = true;
    track.volume = 0.16;
    setOn(true);
    setFailed(false);
    void track.play().catch((error) => {
      if (error.name !== "AbortError" && player.current === track) {
        setOn(false);
        setFailed(true);
      }
    });
  }
  const label = on ? "关闭背景音乐" : "开启背景音乐";
  return (
    <>
      <button
        type="button"
        className={styles.music}
        aria-pressed={on}
        aria-label={label}
        title={label}
        onClick={toggle}
      >
        <Music2 aria-hidden="true" />
        <span className={styles.mobileLabel}>音乐</span>
      </button>
      {failed && (
        <span className={styles.audioError} role="status">
          音乐未能播放，请再点一次音符。
        </span>
      )}
    </>
  );
}
