"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { fullName, LINE_NAMES } from "@/lib/ritual/iching";
import { describeDraw, type DrawResult } from "@/lib/ritual/draw";
import { CardMotif, LotTube, RitualCoin, TarotArtwork } from "./art";
import { TAROT_ARTWORK } from "@/lib/ritual/artwork";
import { facesForToss, RITUAL_MS, ritualStepMs, type CoinFace } from "./ritual-objects";
import styles from "./oracle.module.css";

type Step = 0 | 1 | 2 | 3;

const STEP_TITLES = ["一 · 摇签", "二 · 掷钱起卦", "三 · 翻牌", "作法完成"];
const ACTION_LABELS = ["摇签筒", "掷铜钱", "翻开塔罗"];

interface RitualStageProps {
  question: string;
  draw: DrawResult;
  targetDate: string;
  onDone: () => void;
  onStop: () => void;
}

function prefersReducedMotion() {
  return typeof window !== "undefined" && matchMedia("(prefers-reduced-motion: reduce)").matches;
}

export function HexagramLines({ lines, active }: { lines: number[]; active?: number }) {
  return (
    <ol className={styles.hexLines} aria-label="卦象，自下而上">
      {lines.map((value, index) => {
        const yang = value % 2 === 1;
        const changing = value === 6 || value === 9;
        return (
          <li key={index} className={styles.hexLine} data-yang={yang} data-changing={changing} data-new={index === active}>
            <span className="visually-hidden">
              {LINE_NAMES[index]}爻{yang ? "阳" : "阴"}{changing ? "，变爻" : ""}
            </span>
            <i /><i />
            {changing && <b aria-hidden="true">{value === 9 ? "○" : "×"}</b>}
          </li>
        );
      })}
    </ol>
  );
}

export function RitualStage({ question, draw, targetDate, onDone, onStop }: RitualStageProps) {
  const details = useMemo(() => describeDraw(draw, targetDate), [draw, targetDate]);
  const [step, setStep] = useState<Step>(0);
  const [tosses, setTosses] = useState(0);
  const [animating, setAnimating] = useState(false);
  const [auto, setAuto] = useState(false);
  const [soundEnabled, setSoundEnabled] = useState(false);
  const [soundNotice, setSoundNotice] = useState("");
  const audio = useRef(new Map<string, HTMLAudioElement>());
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const soundTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const actRef = useRef<HTMLButtonElement>(null);
  const statusRef = useRef<HTMLParagraphElement>(null);
  const lock = useRef(false);
  const finished = useRef(false);
  const doneRef = useRef(onDone);
  doneRef.current = onDone;

  useEffect(() => {
    if (step < 3) actRef.current?.focus();
    else statusRef.current?.focus();
  }, [step]);

  useEffect(() => {
    const sounds = audio.current;
    return () => {
      if (timer.current) clearTimeout(timer.current);
      if (soundTimer.current) clearTimeout(soundTimer.current);
      sounds.forEach((sound) => { sound.pause(); });
      sounds.clear();
    };
  }, []);

  useEffect(() => {
    const image = new Image();
    image.src = (TAROT_ARTWORK[draw.tarot.index] ?? TAROT_ARTWORK[0]).src;
  }, [draw.tarot.index]);

  function playSound() {
    if (!soundEnabled) return;
    const source = ["bamboo-shake", "coin-settle", "card-turn"][step];
    if (!source) return;
    let sound = audio.current.get(source);
    if (!sound) {
      sound = new Audio(`/audio/ritual/${source}.wav`);
      sound.volume = 0.7;
      audio.current.set(source, sound);
    }
    const selected = sound;
    const play = () => {
      selected.currentTime = 0;
      void selected.play().catch(() => setSoundNotice("浏览器未能播放音效，可继续作法。"));
    };
    if (soundTimer.current) clearTimeout(soundTimer.current);
    if (step === 1) soundTimer.current = setTimeout(play, 650);
    else play();
  }

  function act() {
    if (lock.current || step === 3) return;
    lock.current = true;
    const duration = ritualStepMs(step, prefersReducedMotion());
    playSound();
    setAnimating(true);
    timer.current = setTimeout(() => {
      lock.current = false;
      setAnimating(false);
      if (step === 0) setStep(1);
      else if (step === 1) {
        const next = tosses + 1;
        setTosses(next);
        if (next === 6) setStep(2);
      } else {
        setStep(3);
        timer.current = setTimeout(() => {
          if (finished.current) return;
          finished.current = true;
          doneRef.current();
        }, prefersReducedMotion() ? RITUAL_MS.reduced : RITUAL_MS.settle);
      }
    }, duration);
  }

  useEffect(() => {
    if (!auto || lock.current || step === 3) return;
    const pause = setTimeout(act, prefersReducedMotion() ? 0 : step === 1 && tosses > 0 ? RITUAL_MS.autoCoin : RITUAL_MS.autoStep);
    return () => clearTimeout(pause);
  });

  const settledToss = step === 1 && tosses > 0 ? draw.coins[tosses - 1] : null;
  const incomingToss = step === 1 && animating && tosses < 6 ? draw.coins[tosses] : null;
  const settledFaces: Array<CoinFace | null> = settledToss == null ? [null, null, null] : facesForToss(settledToss);
  const incomingFaces = incomingToss == null ? null : facesForToss(incomingToss);
  const revealed = [
    step > 0 ? `第 ${details.lot.number} 签 · ${details.lot.level}` : "",
    step > 1 ? `本卦「${fullName(details.coins.primary)}」${details.coins.resulting ? `，之卦「${fullName(details.coins.resulting)}」` : ""}` : "",
  ].filter(Boolean).join("。");

  return (
    <section className={styles.ritual} aria-labelledby="ritual-title">
      <p className={styles.asked}>{question}</p>
      <label className={styles.soundToggle}>
        <input type="checkbox" checked={soundEnabled} onChange={(event) => {
          setSoundEnabled(event.target.checked);
          setSoundNotice("");
          if (!event.target.checked) {
            if (soundTimer.current) clearTimeout(soundTimer.current);
            audio.current.forEach((sound) => { sound.pause(); });
          }
        }} />
        音效
      </label>
      <div className={styles.now}>
        <h1 id="ritual-title" tabIndex={-1}>{STEP_TITLES[step]}</h1>
        {step === 0 && <LotTube className={styles.tube} shaking={animating} />}
        {step === 1 && (
          <>
            <div className={styles.coins} data-flipping={animating} aria-hidden="true">
              {[0, 1, 2].map((coin) => {
                const face: CoinFace = animating
                  ? (tosses > 0 ? settledFaces[coin]! : "blank")
                  : (settledFaces[coin] ?? "blank");
                return (
                  <span key={coin} className={styles.coin} data-face={face}>
                    <RitualCoin face={face} incoming={incomingFaces ? incomingFaces[coin] : null} index={coin} flipping={animating} />
                  </span>
                );
              })}
            </div>
            <HexagramLines lines={draw.coins.slice(0, tosses)} active={tosses - 1} />
            <p className={styles.coinReadout} role="status">{settledToss == null ? "三枚铜钱，依次掷六次" : `第 ${tosses} 掷：${settledFaces.map((face) => face === "head" ? "字" : "背").join(" · ")}`}</p>
          </>
        )}
        {step >= 2 && (
          <div className={styles.tarot} data-flipped={step === 3} data-flipping={step === 2 && animating}>
            <div className={styles.tarotBack} aria-hidden="true"><CardMotif /></div>
            <div className={styles.tarotFace}><TarotArtwork card={details.tarot} reversed={details.tarot.reversed} /></div>
          </div>
        )}
      </div>
      {step === 3 && (
        <p className={styles.slotCaption}>{details.tarot.name} · {details.tarot.reversed ? "逆位" : "正位"}</p>
      )}
      {revealed && <p className={styles.revealed}>已揭：{revealed}</p>}

      <div className={styles.ritualActions}>
        {step < 3 ? (
          <>
            <button type="button" className="primary-button" id="act" ref={actRef} onClick={() => { if (!lock.current && !auto) act(); }} aria-disabled={animating || auto} aria-busy={animating}>
              {ACTION_LABELS[step]}{step === 1 ? `（${tosses}/6）` : ""}
            </button>
            {!auto && (
              <button type="button" className="secondary-button" onClick={() => { setAuto(true); requestAnimationFrame(() => actRef.current?.focus()); }}>
                一键作法
              </button>
            )}
          </>
        ) : (
          <p className={styles.waiting} id="ritual-status" role="status" tabIndex={-1} ref={statusRef}>签文已至</p>
        )}
        <button type="button" className="text-button" onClick={onStop}>取消这一卦</button>
      </div>
      <p className={styles.ritualNote}>签、卦、牌在按下起卦时已在本机生成。作法完成后再解读。</p>
      {soundNotice && <p className={styles.ritualNote} role="status">{soundNotice}</p>}
    </section>
  );
}
