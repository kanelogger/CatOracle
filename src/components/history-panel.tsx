"use client";

import { useId, useRef, useState } from "react";
import { ArrowLeft, ArrowRight, Trash2 } from "lucide-react";
import { DEMO_LABEL, DEMO_VERSION } from "@/lib/demo-reading";
import { gradeFromLotNumber } from "@/lib/ritual/grade";
import type { Reading } from "@/lib/types";
import { OraclePortrait } from "./art";
import styles from "./utility-views.module.css";

interface HistoryPanelProps {
  records: Reading[];
  busy: boolean;
  onOpen: (record: Reading) => void;
  onClear: () => boolean;
  onBack: () => void;
}

function formatDate(value: string) {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "日期未知";
  return new Intl.DateTimeFormat("zh-CN", {
    year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit",
    hour12: false, timeZone: "Asia/Shanghai",
  }).format(date);
}

export function HistoryPanel({ records, busy, onOpen, onClear, onBack }: HistoryPanelProps) {
  const [clearConfirm, setClearConfirm] = useState(false);
  const [clearFailed, setClearFailed] = useState(false);
  const cancelButton = useRef<HTMLButtonElement>(null);
  const id = useId();

  return (
    <section className={styles.page} aria-labelledby={`${id}-title`}>
      <button className="back-link" onClick={onBack} type="button"><ArrowLeft size={16} aria-hidden="true" /> 回去问卦</button>
      <header className={styles.pageHeader}>
        <h1 id={`${id}-title`} className={styles.title} tabIndex={-1}>签匣</h1>
        <p className={styles.intro}>最近 20 张签文，只保存在当前浏览器。</p>
      </header>

      {busy && <p className={styles.busyNote} role="status">签文书写中，结束后可以打开或清空签匣。</p>}

      {records.length > 0 ? (
        <>
          <div className={styles.archiveToolbar}>
            <p>{records.length} 张签文 <span>· 北京时间</span></p>
            <button type="button" className={`text-button ${styles.danger}`} disabled={busy || clearConfirm}
              onClick={() => { setClearFailed(false); setClearConfirm(true); requestAnimationFrame(() => cancelButton.current?.focus()); }}>
              <Trash2 size={16} aria-hidden="true" /> 清空
            </button>
          </div>
          {clearConfirm && (
            <div className={styles.clearConfirmation} role="group" aria-label="确认清空签匣">
              <p>清空全部 {records.length} 张签文？清空后无法恢复。</p>
              {clearFailed && <p className={styles.fieldError} role="alert">清空失败，请检查浏览器存储权限。</p>}
              <div>
                <button ref={cancelButton} type="button" className="text-button" onClick={() => setClearConfirm(false)}>保留</button>
                <button type="button" className={`secondary-button ${styles.danger}`} disabled={busy}
                  onClick={() => { if (onClear()) setClearConfirm(false); else setClearFailed(true); }}>确认清空</button>
              </div>
            </div>
          )}
          <ol className={styles.historyList}>
            {records.map((record) => (
              <li key={record.id}>
                <button className={styles.historyRow} type="button" disabled={busy} onClick={() => onOpen(record)}>
                  <span className={styles.historySeal}>{gradeFromLotNumber(record.draw?.lot) ?? "签"}</span>
                  <span className={styles.historyContent}>
                    <strong>{record.question}</strong>
                    <span className={styles.historyMeta}>
                      {record.result?.title && <span>{record.result.title}</span>}
                      <time dateTime={record.createdAt}>{formatDate(record.createdAt)}</time>
                      {record.date && <span>所问 {record.date}</span>}
                      {record.interrupted && <span>部分内容</span>}
                      {record.isDemo && <span>{DEMO_LABEL}</span>}
                      {record.isDemo && <span>{DEMO_VERSION}</span>}
                    </span>
                  </span>
                  <ArrowRight size={18} aria-hidden="true" />
                </button>
              </li>
            ))}
          </ol>
        </>
      ) : (
        <div className={styles.emptyState}>
          <OraclePortrait className={styles.emptyPortrait} />
          <h2>签匣还空着</h2>
          <p>问过一卦之后，签文会留在这里，随时可以回来重看。</p>
          <button className="primary-button" type="button" onClick={onBack}>去问卦 <ArrowRight size={17} aria-hidden="true" /></button>
        </div>
      )}
    </section>
  );
}
