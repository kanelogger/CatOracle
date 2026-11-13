"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { LoaderCircle } from "lucide-react";
import { fullName, LINE_NAMES } from "@/lib/ritual/iching";
import { describeDraw, type DrawResult } from "@/lib/ritual/draw";
import { LotTube } from "./art";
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
    const duration = prefersReducedMotion() ? 60 : step === 1 ? 650 : 1000;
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
        timer.current = setTimeout(() => doneRef.current(), prefersReducedMotion() ? 60 : 900);
      }
    }, duration);
  }

  useEffect(() => {
    if (!auto || animating || step === 3) return;
    const pause = setTimeout(act, prefersReducedMotion() ? 0 : step === 1 && tosses > 0 ? 120 : 380);
    return () => clearTimeout(pause);
  });

  const heads = step === 1 && !animating && tosses > 0 ? draw.coins[tosses - 1] - 6 : -1;

  return (
    <section className={styles.ritual} aria-labelledby="ritual-title">
      <header className={styles.ritualHeader}>
        <p className={styles.kicker}>猫道士开坛 · 为你所问</p>
        <h1 id="ritual-title" tabIndex={-1}>「{question}」</h1>
        <ol className={styles.steps} aria-label="作法进度">
          {STEP_TITLES.slice(0, 3).map((title, index) => (
            <li key={title} data-state={index < step ? "done" : index === step ? "current" : "todo"}>{title}</li>
          ))}
        </ol>
      </header>

      <div className={styles.altar}>
        <div className={styles.altarSlot} data-active={step === 0}>
          <h2>猫签</h2>
          {step === 0 ? (
            <LotTube className={styles.tube} shaking={animating} />
          ) : (
            <div className={styles.lotStick} data-level={details.lot.level}>
              <strong>第 {details.lot.number} 签</strong>
              <span>{details.lot.level}签</span>
            </div>
          )}
          {step > 0 && <p className={styles.slotCaption}>{details.lot.poem.join("，")}</p>}
        </div>

        <div className={styles.altarSlot} data-active={step === 1}>
          <h2>铜钱卦</h2>
          <div className={styles.coins} data-flipping={step === 1 && animating} aria-hidden="true">
            {[0, 1, 2].map((coin) => (
              <span key={coin} className={styles.coin} data-face={heads < 0 ? "blank" : coin < heads ? "head" : "tail"}>
                {heads < 0 ? "" : coin < heads ? "字" : "背"}
              </span>
            ))}
          </div>
          <HexagramLines lines={draw.coins.slice(0, step > 1 ? 6 : tosses)} active={step === 1 ? tosses - 1 : undefined} />
          <p className={styles.slotCaption}>
            {step > 1
              ? `本卦「${fullName(details.coins.primary)}」${details.coins.resulting ? ` → 之卦「${fullName(details.coins.resulting)}」` : ""}`
              : step === 1 ? `第 ${Math.min(tosses + 1, 6)} / 6 掷` : "等待摇签"}
          </p>
        </div>

        <div className={styles.altarSlot} data-active={step === 2}>
          <h2>塔罗</h2>
          <div className={styles.tarot} data-flipped={step === 3} data-flipping={step === 2 && animating}>
            <div className={styles.tarotBack} aria-hidden="true"><span className={styles.tarotMark} /></div>
            <div className={styles.tarotFace} data-reversed={details.tarot.reversed}>
              <small>{details.tarot.numeral}</small>
              <strong>{details.tarot.catName}</strong>
              <span>{details.tarot.name}</span>
            </div>
          </div>
          <p className={styles.slotCaption}>
            {step === 3 ? `${details.tarot.name} · ${details.tarot.reversed ? "逆位" : "正位"}` : "牌面朝下"}
          </p>
        </div>
      </div>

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
