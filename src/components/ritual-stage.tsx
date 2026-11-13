"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { LoaderCircle } from "lucide-react";
import { fullName, LINE_NAMES } from "@/lib/ritual/iching";
import { describeDraw, type DrawResult } from "@/lib/ritual/draw";
import { CardMotif, LotTube, RitualCoin } from "./art";
import { cardShadowInner, facesForToss, RITUAL_MS, ritualStepMs, type CoinFace } from "./ritual-objects";
import styles from "./oracle.module.css";

type Step = 0 | 1 | 2 | 3;

const STEP_TITLES = ["一 · 摇签", "二 · 掷钱起卦", "三 · 翻牌", "作法完成"];
const ACTION_LABELS = ["摇签筒", "掷铜钱", "翻开塔罗"];

interface RitualStageProps {
  question: string;
  draw: DrawResult;
  targetDate: string;
  /** True while the model has not produced visible text yet. */
  waiting: boolean;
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

export function RitualStage({ question, draw, targetDate, waiting, onDone, onStop }: RitualStageProps) {
  const details = useMemo(() => describeDraw(draw, targetDate), [draw, targetDate]);
  const [step, setStep] = useState<Step>(0);
  const [tosses, setTosses] = useState(0);
  const [animating, setAnimating] = useState(false);
  const [auto, setAuto] = useState(false);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const actRef = useRef<HTMLButtonElement>(null);
  const statusRef = useRef<HTMLParagraphElement>(null);
  const doneRef = useRef(onDone);
  doneRef.current = onDone;

  useEffect(() => {
    if (step < 3) actRef.current?.focus();
    else statusRef.current?.focus();
  }, [step]);

  useEffect(() => () => { if (timer.current) clearTimeout(timer.current); }, []);

  function act() {
    if (animating || step === 3) return;
    const duration = ritualStepMs(step, prefersReducedMotion());
    setAnimating(true);
    timer.current = setTimeout(() => {
      setAnimating(false);
      if (step === 0) setStep(1);
      else if (step === 1) {
        const next = tosses + 1;
        setTosses(next);
        if (next === 6) setStep(2);
      } else {
        setStep(3);
        timer.current = setTimeout(() => doneRef.current(), prefersReducedMotion() ? RITUAL_MS.reduced : RITUAL_MS.settle);
      }
    }, duration);
  }

  useEffect(() => {
    if (!auto || animating || step === 3) return;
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
      <p className={styles.kicker}>为你所问</p>
      <p className={styles.asked}>{question}</p>
      <ol className={styles.steps} aria-label="作法进度">
        {STEP_TITLES.slice(0, 3).map((title, index) => (
          <li key={title} data-state={index < step ? "done" : index === step ? "current" : "todo"}>{title}</li>
        ))}
      </ol>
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
                    <RitualCoin face={face} incoming={incomingFaces ? incomingFaces[coin] : null} index={coin} />
                  </span>
                );
              })}
            </div>
            <HexagramLines lines={draw.coins.slice(0, tosses)} active={tosses - 1} />
          </>
        )}
        {step >= 2 && (
          <div className={styles.tarot} data-flipped={step === 3} data-flipping={step === 2 && animating}>
            <svg className={styles.tarotShadow} viewBox="0 0 120 16" aria-hidden="true" dangerouslySetInnerHTML={{ __html: cardShadowInner() }} />
            <div className={styles.tarotBack} aria-hidden="true"><CardMotif /></div>
            <div className={styles.tarotFace} data-reversed={details.tarot.reversed}>
              <small>{details.tarot.numeral}</small>
              <strong>{details.tarot.catName}</strong>
              <span>{details.tarot.name}</span>
            </div>
          </div>
        )}
      </div>
      <p className={styles.slotCaption}>
        {step === 0 && "签筒待摇"}
        {step === 1 && `第 ${Math.min(tosses + 1, 6)} / 6 掷`}
        {step === 2 && "牌面朝下"}
        {step === 3 && `${details.tarot.name} · ${details.tarot.reversed ? "逆位" : "正位"}`}
      </p>
      {revealed && <p className={styles.revealed}>已揭：{revealed}</p>}

      <div className={styles.ritualActions}>
        {step < 3 ? (
          <>
            <button type="button" className="primary-button" ref={actRef} onClick={() => { if (!animating && !auto) act(); }} aria-disabled={animating || auto} aria-busy={animating}>
              {ACTION_LABELS[step]}{step === 1 ? `（${tosses}/6）` : ""}
            </button>
            {!auto && (
              <button type="button" className="secondary-button" onClick={() => { setAuto(true); requestAnimationFrame(() => actRef.current?.focus()); }}>
                一键作法
              </button>
            )}
          </>
        ) : (
          <p className={styles.waiting} role="status" tabIndex={-1} ref={statusRef}>
            {waiting && <LoaderCircle size={18} className="spin" aria-hidden="true" />}
            {waiting ? "猫道士正在推演五术…" : "签文已至"}
          </p>
        )}
        <button type="button" className="text-button" onClick={onStop}>取消这一卦</button>
      </div>
      <p className={styles.ritualNote}>签、卦、牌在你按下「起卦」时已由浏览器随机生成；动画只是把它们一一揭开。</p>
    </section>
  );
}
