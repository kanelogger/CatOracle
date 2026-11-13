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
    <section className={styles.ask} aria-labelledby="ask-title">
      <OraclePortrait className={styles.hero} />
      <div className={styles.askBody}>
        <h1 id="ask-title" tabIndex={-1}>问猫道士</h1>
        <form className={styles.askForm} onSubmit={props.onSubmit} noValidate>
          <div className={styles.field}>
            <label htmlFor="date">哪一天 <span>不填就是今天</span></label>
            <div className={styles.dateLine}>
              <input
                id="date"
                type="text"
                inputMode="numeric"
                autoComplete="off"
                size={8}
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
                选日子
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
          <label htmlFor="question">问什么</label>
          <textarea
            id="question"
            ref={inputRef}
            value={question}
            onChange={(event) => props.onQuestionChange(event.target.value)}
            placeholder="例如：我明天的面试"
            rows={2}
            maxLength={1200}
            aria-invalid={!!error}
            aria-describedby={error ? "ask-error" : undefined}
          />
          {error && <p id="ask-error" className={styles.error} role="alert">{error}</p>}
          <div className={styles.examples} aria-label="示例问题">
            {EXAMPLES.map((example) => (
              <button key={example} type="button" onClick={() => props.onQuestionChange(example)}>
                {example}
              </button>
            ))}
          </div>
          <div className={styles.askActions}>
            <button type="submit" className="primary-button">起卦</button>
          </div>
        </form>
      </div>
    </section>
  );
}
