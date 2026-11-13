"use client";

import { useRef, type FormEvent, RefObject } from "react";
import { OraclePortrait } from "./art";
import styles from "./oracle.module.css";

const EXAMPLES = ["我明天的面试", "这周我的桃花运", "我家猫今天会不会拆家"];

interface AskFormProps {
  question: string;
  date: string;
  error: string;
  inputRef: RefObject<HTMLTextAreaElement | null>;
  onQuestionChange: (value: string) => void;
  onDateChange: (value: string) => void;
  onSubmit: (event: FormEvent) => void;
}

export function AskForm(props: AskFormProps) {
  const { question, date, error, inputRef } = props;
  const pickerRef = useRef<HTMLInputElement>(null);
  return (
    <section className={styles.slip} aria-labelledby="ask-title">
      <div className={styles.mast}>
        <OraclePortrait className={styles.mark} />
        <div>
          <p className={styles.meta}>示例签 · 未调用模型</p>
          <h1 id="ask-title" tabIndex={-1}>问一句</h1>
        </div>
      </div>
      <form className={styles.askForm} onSubmit={props.onSubmit} noValidate>
        <div className={styles.askHead}>
          <label htmlFor="question">问什么</label>
          <div className={styles.when}>
            <label htmlFor="date">哪一天</label>
            <input
              id="date"
              type="text"
              inputMode="numeric"
              autoComplete="off"
              size={8}
              placeholder="今天"
              value={date}
              onChange={(event) => props.onDateChange(event.target.value)}
            />
            <button
              type="button"
              className={styles.datePick}
              onClick={() => {
                const picker = pickerRef.current;
                if (!picker) return;
                if (typeof picker.showPicker === "function") picker.showPicker();
                else picker.click();
              }}
            >
              选
            </button>
            <input
              ref={pickerRef}
              className={styles.dateNative}
              type="date"
              tabIndex={-1}
              aria-hidden="true"
              value={/^\d{4}-\d{2}-\d{2}$/.test(date) ? date : ""}
              onChange={(event) => props.onDateChange(event.target.value)}
            />
          </div>
        </div>
        <textarea
          id="question"
          ref={inputRef}
          value={question}
          onChange={(event) => props.onQuestionChange(event.target.value)}
          placeholder="例如：我明天的面试"
          rows={1}
          maxLength={1200}
          aria-invalid={!!error}
          aria-describedby={error ? "ask-error" : undefined}
        />
        {error && <p id="ask-error" className={styles.error} role="alert">{error}</p>}
        <div className={styles.index} aria-label="示例问题">
          {EXAMPLES.map((example, index) => (
            <button key={example} type="button" onClick={() => props.onQuestionChange(example)}>
              <span>0{index + 1}</span>{example}
            </button>
          ))}
        </div>
        <button type="submit" className={styles.cast}>起卦</button>
      </form>
    </section>
  );
}
