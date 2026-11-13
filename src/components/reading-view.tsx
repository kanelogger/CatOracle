"use client";

import { forwardRef, useMemo, useRef, useState, type ReactNode } from "react";
import ReactMarkdown from "react-markdown";
import { ArrowLeft, Check, Copy, Download, ImageDown, LoaderCircle, RotateCcw, Square } from "lucide-react";
import {
  ART_KEYS,
  ART_NAMES,
  parsePartialReading,
  type PartialReading,
} from "@/lib/reading-schema";
import { beijingDate } from "@/lib/ritual/astro";
import { describeDraw, type DrawDetails } from "@/lib/ritual/draw";
import { fullName } from "@/lib/ritual/iching";
import { DEMO_LABEL, DEMO_VERSION } from "@/lib/demo-reading";
import { gradeTone } from "@/lib/ritual/grade";
import type { Reading } from "@/lib/types";
import { HexagramLines } from "./ritual-stage";
import styles from "./oracle.module.css";

interface ReadingViewProps {
  reading: Reading;
  busy: boolean;
  error: string;
  copied: boolean;
  onCopy: () => void;
  onDownload: () => void;
  onStop: () => void;
  onEdit: () => void;
  onNew: () => void;
  onNotice: (message: string) => void;
}

const VERDICT_TONE: Record<string, string> = {
  大吉: "great", 吉: "good", 小吉: "good", 平: "even", 小凶: "bad", 凶: "bad",
};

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

function Sheet({ view, question, date, streaming, facts, grade }: { view: PartialReading; question: string; date?: string; streaming: boolean; facts?: ReactNode; grade?: string }) {
  const arts = ART_KEYS.map((key) => view.arts?.find((art) => art.key === key));
  const seal = grade ?? view.verdict ?? "…";
  const tone = grade ? gradeTone(grade) : view.verdict ? VERDICT_TONE[view.verdict] : "pending";
  return (
    <>
      <header className={styles.sheetHeader}>
        <div className={styles.seal} data-tone={tone} aria-label={grade ? `签等：${grade}` : view.verdict ? `吉凶：${view.verdict}` : "吉凶推演中"}>
          {seal}
        </div>
        <div>
          <p className={styles.sheetQuestion}>{question}{date ? ` · ${date}` : ""}</p>
          <h1 id="reading-title" tabIndex={-1}>{view.title ?? "猫道士正在落笔…"}</h1>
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
        {arts.map((art, index) =>
          art?.headline || art?.text ? (
            <article key={ART_KEYS[index]} className={styles.artCard}>
              <h2><small>{ART_NAMES[ART_KEYS[index]]}</small>{art.headline}</h2>
              {art.text && <p>{art.text}</p>}
            </article>
          ) : streaming ? (
            <article key={ART_KEYS[index]} className={styles.artCard} data-pending="true" aria-hidden="true">
              <h2><small>{ART_NAMES[ART_KEYS[index]]}</small>推演中…</h2>
            </article>
          ) : null,
        )}
        </div>
        {view.lucky && (view.lucky.color || view.lucky.direction || view.lucky.hour) && (
          <dl className={styles.lucky}>
            {view.lucky.color && <div><dt>幸运色</dt><dd>{view.lucky.color}</dd></div>}
            {view.lucky.direction && <div><dt>吉方</dt><dd>{view.lucky.direction}</dd></div>}
            {view.lucky.hour && <div><dt>吉时</dt><dd>{view.lucky.hour}</dd></div>}
          </dl>
        )}
        {facts}
      </details>
    </>
  );
}

const ShareCard = forwardRef<HTMLDivElement, { reading: Reading; view: PartialReading; details?: DrawDetails }>(
  function ShareCard({ reading, view, details }, ref) {
    return (
      <div className={styles.shareStage} aria-hidden="true" inert>
        <div ref={ref} className={styles.shareCard}>
          <p className={styles.shareBrand}>喵玄子 · CatOracle{reading.isDemo ? ` · ${DEMO_VERSION}` : ""}</p>
          {reading.isDemo && <p className={styles.shareFoot}>{DEMO_LABEL}</p>}
          <div className={styles.seal} data-tone={details ? gradeTone(details.lot.level) : "even"}>{details?.lot.level ?? view.verdict}</div>
          <p className={styles.sheetQuestion}>{reading.question}{reading.date ? ` · ${reading.date}` : ""}</p>
          <h2 className={styles.shareTitle}>{view.title}</h2>
          {!!view.poem?.length && (
            <blockquote className={styles.poem}>{view.poem.map((line, index) => <span key={index}>{line}{index % 2 === 0 ? "，" : "。"}</span>)}</blockquote>
          )}
          {details && <HexagramLines lines={details.coins.lines} />}
          {details && <DrawStrip details={details} />}
          <p className={styles.shareAdvice}>{view.advice}</p>
          <p className={styles.shareFoot}>猫咪只负责脑洞，现实请交给事实 · 仅供娱乐</p>
        </div>
      </div>
    );
  },
);

export function ReadingView(props: ReadingViewProps) {
  const { reading, busy, error, copied } = props;
  const shareRef = useRef<HTMLDivElement>(null);
  const [sharing, setSharing] = useState(false);
  const view: PartialReading | null = useMemo(
    () => reading.result ?? (busy ? parsePartialReading(reading.content) : null),
    [reading.result, reading.content, busy],
  );
  const details = useMemo(
    () => (reading.draw ? describeDraw(reading.draw, reading.date ?? beijingDate(new Date(reading.createdAt))) : undefined),
    [reading.draw, reading.date, reading.createdAt],
  );
  const status = reading.isDemo
    ? `${DEMO_LABEL} · ${DEMO_VERSION}`
    : busy ? "签文书写中" : reading.interrupted ? "已中断 · 部分内容" : `${reading.modelName} 所书`;

  async function exportImage() {
    if (sharing) return;
    setSharing(true);
    try {
      const { toPng } = await import("html-to-image");
      await new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve)));
      if (!shareRef.current) throw new Error("Share card not mounted");
      const url = await toPng(shareRef.current, { pixelRatio: 2, cacheBust: true });
      const link = document.createElement("a");
      link.href = url;
      link.download = `CatOracle-${reading.createdAt.slice(0, 10)}.png`;
      link.click();
    } catch {
      props.onNotice("分享图生成失败，可以改用复制或下载文字。");
    } finally {
      setSharing(false);
    }
  }

  const raw = reading.content.trim();
  return (
    <article className={styles.reader} aria-labelledby="reading-title">
      <div className={styles.toolbar}>
        <button type="button" className="back-link" onClick={props.onEdit} disabled={busy}>
          <ArrowLeft size={16} aria-hidden="true" /> 改问题
        </button>
        <div className={styles.tools}>
          {busy && <button type="button" className="text-button" onClick={props.onStop}><Square size={14} aria-hidden="true" /> 停笔</button>}
          <button type="button" className="text-button" onClick={props.onCopy} disabled={busy || !raw}>
            {copied ? <Check size={16} aria-hidden="true" /> : <Copy size={16} aria-hidden="true" />}{copied ? "已复制" : "复制"}
          </button>
          <button type="button" className="text-button" onClick={props.onDownload} disabled={busy || !raw}>
            <Download size={16} aria-hidden="true" /> 下载
          </button>
          {view && !busy && (
            <button type="button" className="text-button" onClick={exportImage} disabled={sharing}>
              {sharing ? <LoaderCircle size={16} className="spin" aria-hidden="true" /> : <ImageDown size={16} aria-hidden="true" />} 分享图
            </button>
          )}
        </div>
      </div>

      <div className={styles.sheet}>
        {!reading.isDemo && (
          <p className={styles.status} role="status">
            {busy && <LoaderCircle className="spin" size={14} aria-hidden="true" />}{status}
          </p>
        )}
        {view ? (
          <Sheet view={view} question={reading.question} date={reading.date} streaming={busy} grade={details?.lot.level} facts={details && <DrawStrip details={details} />} />
        ) : (
          <>
            <header className={styles.sheetHeader}>
              <div className={styles.seal} data-tone="even">原文</div>
              <div>
                <p className={styles.sheetQuestion}>{reading.question}{reading.date ? ` · ${reading.date}` : ""}</p>
                <h1 id="reading-title" tabIndex={-1}>猫道士的原文签</h1>
              </div>
            </header>
            {raw.startsWith("{") ? (
              <pre className={styles.rawText}>{raw}</pre>
            ) : (
              <div className={styles.markdown}><ReactMarkdown>{raw}</ReactMarkdown></div>
            )}
          </>
        )}
        {!view && details && <DrawStrip details={details} />}
        <p className={styles.disclaimer}>猫咪只负责脑洞，现实请交给事实。本签仅供娱乐。</p>
      </div>

      {error && <p className={styles.error} role="alert">{error}</p>}
      <div className={styles.readerActions}>
        <button type="button" className="primary-button" onClick={props.onNew} disabled={busy}>
          <RotateCcw size={17} aria-hidden="true" /> 再问一卦
        </button>
      </div>
      {view && sharing && <ShareCard ref={shareRef} reading={reading} view={view} details={details} />}
    </article>
  );
}
