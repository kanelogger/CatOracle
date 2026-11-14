"use client";

import { DEMO_LABEL, DEMO_VERSION } from "@/lib/demo-reading";
import { gradeFromLotNumber } from "@/lib/ritual/grade";
import type { Reading } from "@/lib/types";
import styles from "./utility-views.module.css";

interface HistoryPanelProps {
  records: Reading[];
  onOpen: (record: Reading) => void;
}

function listLabel(record: Reading): string {
  const grade = gradeFromLotNumber(record.draw?.lot);
  const prefix = grade ? `${grade}签` : "签";
  if (record.isDemo) return `${prefix} · ${DEMO_LABEL} · ${DEMO_VERSION}`;
  return `${prefix} · ${record.modelName}${record.interrupted ? " · 部分内容" : ""}`;
}

export function HistoryPanel({ records, onOpen }: HistoryPanelProps) {
  return (
    <section className={styles.page} aria-labelledby="history-title">
      <h1 id="history-title" className={styles.title} tabIndex={-1}>签匣</h1>
      <p className={styles.intro}>最近 20 张签文，只保存在当前浏览器。</p>
      {records.length > 0 ? (
        <ol className={styles.historyList}>
          {records.map((record) => (
            <li key={record.id}>
              <button className={styles.historyRow} type="button" onClick={() => onOpen(record)}>
                <span className={styles.historyContent}>
                  <strong>{record.question}</strong>
                  <span className={styles.historyMeta}>{listLabel(record)}</span>
                </span>
              </button>
            </li>
          ))}
        </ol>
      ) : (
        <div className={styles.emptyState}>
          <h2>签匣还空着</h2>
          <p>问过一卦之后，签文会留在这里。</p>
        </div>
      )}
    </section>
  );
}
