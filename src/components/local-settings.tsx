"use client";

import { DEMO_VERSION } from "@/lib/demo-reading";
import styles from "./utility-views.module.css";

/** The only 请神 screen. It does not collect a key or offer a model. */
export function LocalSettings() {
  return (
    <section className={styles.page} aria-labelledby="settings-title">
      <h1 id="settings-title" className={styles.title} tabIndex={-1}>请神</h1>
      <p className={styles.intro}>{DEMO_VERSION} 是不可连接的示例。这里不收集 API Key，也不连接模型。</p>
      <p className={styles.intro}>问卦会在本机完成摇签、掷钱和翻牌，并给出当次示例签。</p>
    </section>
  );
}
