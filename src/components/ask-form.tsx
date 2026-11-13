"use client";

import type { FormEvent, RefObject } from "react";
import { Settings2 } from "lucide-react";
import { DEMO_VERSION } from "@/lib/demo-reading";
import type { ModelConfig } from "@/lib/types";
import { BaguaRing, CatDaoist } from "./art";
import styles from "./oracle.module.css";

const EXAMPLES = [
  { question: "黄仁勋的吉凶", date: "2026-11-19" },
  { question: "我明天的面试", date: "" },
  { question: "这周我的桃花运", date: "" },
  { question: "我家猫今天会不会拆家", date: "" },
];

interface AskFormProps {
  question: string;
  date: string;
  error: string;
  configs: ModelConfig[];
  activeId: string;
  active: ModelConfig;
  inputRef: RefObject<HTMLTextAreaElement | null>;
  onQuestionChange: (value: string) => void;
  onDateChange: (value: string) => void;
  onSelectModel: (id: string) => void;
  onSettings: () => void;
  onSubmit: (event: FormEvent) => void;
  onDemo: () => void;
}

export function AskForm(props: AskFormProps) {
  const { question, date, error, configs, activeId, active, inputRef } = props;
  return (
    <section className={styles.ask} aria-labelledby="ask-title">
      <div className={styles.hero}>
        <BaguaRing className={styles.heroRing} />
        <CatDaoist className={styles.heroCat} />
      </div>

      <div className={styles.askBody}>
        <p className={styles.kicker}>喵玄子 · 夜观星象</p>
        <h1 id="ask-title" tabIndex={-1}>问猫道士，某人某天，是吉是凶</h1>
        <p className={styles.lede}>
          摇一支猫签，掷六次铜钱，翻一张塔罗。猫道士再把紫微斗数、奇门遁甲、梅花易数、占星术和塔罗牌揉在一起，给你写一张签文。
        </p>

        <form className={styles.askForm} onSubmit={props.onSubmit} noValidate>
          <label htmlFor="question">问谁，问什么</label>
          <textarea
            id="question"
            ref={inputRef}
            value={question}
            onChange={(event) => props.onQuestionChange(event.target.value)}
            placeholder="例如：黄仁勋的吉凶 / 我下周的财运"
            rows={2}
            maxLength={1200}
            aria-invalid={!!error}
            aria-describedby={error ? "ask-error" : undefined}
          />
          <div className={styles.examples} aria-label="示例问题">
            {EXAMPLES.map((example) => (
              <button
                key={example.question}
                type="button"
                onClick={() => {
                  props.onQuestionChange(example.question);
                  props.onDateChange(example.date);
                }}
              >
                {example.question}{example.date ? ` · ${example.date.slice(5)}` : ""}
              </button>
            ))}
          </div>

          <div className={styles.askRow}>
            <div className={styles.field}>
              <label htmlFor="date">哪一天 <span>不填就是今天</span></label>
              <input id="date" type="date" value={date} onChange={(event) => props.onDateChange(event.target.value)} />
            </div>
            <div className={styles.field}>
              <label htmlFor="model">请哪位神仙</label>
              <div className={styles.modelPicker}>
                <select id="model" value={activeId} onChange={(event) => props.onSelectModel(event.target.value)}>
                  {configs.map((config) => (
                    <option key={config.id} value={config.id}>{config.name}</option>
                  ))}
                </select>
                <button type="button" className={styles.iconButton} onClick={props.onSettings} aria-label="模型设置">
                  <Settings2 size={18} aria-hidden="true" />
                </button>
              </div>
            </div>
          </div>

          {error && <p id="ask-error" className={styles.error} role="alert">{error}</p>}
          {!active.apiKey && (
            <p className={styles.hint}>未填写 API Key。点「起卦」会在本机走完示例作法，不调用模型。{DEMO_VERSION}。</p>
          )}

          <div className={styles.askActions}>
            <button type="submit" className="primary-button">起卦</button>
            <button type="button" className="text-button" onClick={props.onDemo}>示例起卦</button>
          </div>
        </form>
      </div>
    </section>
  );
}
