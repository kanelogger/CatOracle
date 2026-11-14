"use client";

import { useMemo } from "react";
import { ART_KEYS, ART_NAMES, type OracleReading } from "@/lib/reading-schema";
import { beijingDate } from "@/lib/ritual/astro";
import { describeDraw, type DrawDetails } from "@/lib/ritual/draw";
import { fullName } from "@/lib/ritual/iching";
import { gradeTone } from "@/lib/ritual/grade";
import type { Reading } from "@/lib/types";
import styles from "./oracle.module.css";

interface ReadingViewProps {
  reading: Reading;
  warning?: string;
}

function DrawStrip({ details }: { details: DrawDetails }) {
  return (
    <dl className={styles.drawStrip}>
      <div><dt>猫签</dt><dd>第 {details.lot.number} 签 · {details.lot.level}</dd></div>
      <div>
        <dt>铜钱卦</dt>
        <dd>{fullName(details.coins.primary)}{details.coins.resulting ? ` → ${fullName(details.coins.resulting)}` : ""}</dd>
      </div>
      <div><dt>梅花</dt><dd>{fullName(details.meihua.hexagram)}</dd></div>
      <div><dt>塔罗</dt><dd>{details.tarot.name}{details.tarot.reversed ? "（逆）" : "（正）"}</dd></div>
      <div><dt>太阳</dt><dd>{details.sunSign.symbol} {details.sunSign.name}</dd></div>
    </dl>
  );
}

function Sheet({ view, question, date, details }: { view: OracleReading; question: string; date?: string; details?: DrawDetails }) {
  const grade = details?.lot.level;
  return (
    <>
      <header className={styles.sheetHeader}>
        <div className={styles.seal} data-tone={grade ? gradeTone(grade) : "pending"} aria-label={grade ? `签等：${grade}` : "签等"}>
          {grade ?? view.verdict}
        </div>
        <div>
          <p className={styles.sheetQuestion}>{question}{date ? ` · ${date}` : ""}</p>
          <h1 id="reading-title" tabIndex={-1}>{view.title}</h1>
        </div>
      </header>
      {!!view.poem?.length && (
        <blockquote className={styles.poem}>
          {view.poem.map((line, index) => <span key={index}>{line}{index % 2 === 0 ? "，" : "。"}</span>)}
        </blockquote>
      )}
      {view.advice && (
        <section className={styles.advice}>
          <h2>这一签说</h2>
          <p>{view.advice}</p>
        </section>
      )}
      {view.summary && <p className={styles.summary}>{view.summary}</p>}
      <details className={styles.basis}>
        <summary>抽出的依据</summary>
        <div className={styles.arts}>
          {view.arts.map((art) => (
            <article key={art.key} className={styles.artCard}>
              <h2><small>{ART_NAMES[art.key] ?? ART_KEYS.find((key) => key === art.key)}</small>{art.headline}</h2>
              <p>{art.text}</p>
            </article>
          ))}
        </div>
        {view.lucky && (view.lucky.color || view.lucky.direction || view.lucky.hour) && (
          <dl className={styles.lucky}>
            {view.lucky.color && <div><dt>幸运色</dt><dd>{view.lucky.color}</dd></div>}
            {view.lucky.direction && <div><dt>吉方</dt><dd>{view.lucky.direction}</dd></div>}
            {view.lucky.hour && <div><dt>吉时</dt><dd>{view.lucky.hour}</dd></div>}
          </dl>
        )}
        {details && <DrawStrip details={details} />}
      </details>
    </>
  );
}

export function ReadingView({ reading, warning = "" }: ReadingViewProps) {
  const details = useMemo(
    () => (reading.draw ? describeDraw(reading.draw, reading.date ?? beijingDate(new Date(reading.createdAt))) : undefined),
    [reading.draw, reading.date, reading.createdAt],
  );
  return (
    <div className={styles.reader}>
      {warning && <p className={styles.ritualNote} role="status">{warning}</p>}
      <article className={styles.sheet} id="reading" aria-labelledby="reading-title">
        {reading.result ? (
          <Sheet view={reading.result} question={reading.question} date={reading.date} details={details} />
        ) : (
          <header className={styles.sheetHeader}>
            <div className={styles.seal} data-tone="pending">签</div>
            <div>
              <p className={styles.sheetQuestion}>{reading.question}{reading.date ? ` · ${reading.date}` : ""}</p>
              <h1 id="reading-title" tabIndex={-1}>这张签文无法读出</h1>
            </div>
          </header>
        )}
      </article>
    </div>
  );
}
