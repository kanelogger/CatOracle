"use client";

import { useEffect, useRef, type FormEvent, type RefObject } from "react";
import { ORACLE_PORTRAIT_SRC } from "./art";
import { applyQuestionField } from "./question-field";
import styles from "./oracle.module.css";

const EXAMPLES = ["我明天的面试", "这周我的桃花运", "我家猫今天会不会拆家"];

interface AskFormProps {
  readingMode?: string;
  question: string;
  date: string;
  error: string;
  invalid?: "" | "question" | "date";
  inputRef: RefObject<HTMLTextAreaElement | null>;
  onQuestionChange: (value: string) => void;
  onDateChange: (value: string) => void;
  onSubmit: (event: FormEvent) => void;
}

export function AskForm(props: AskFormProps) {
  const { question, date, error, invalid = error ? "question" : "", inputRef } = props;
  const pickerRef = useRef<HTMLInputElement>(null);
  const composing = useRef(false);

  useEffect(() => {
    if (inputRef.current) applyQuestionField(inputRef.current, composing.current);
    let cancel = false;
    document.fonts?.ready.then(() => {
      if (!cancel && inputRef.current) applyQuestionField(inputRef.current, composing.current);
    });
    return () => { cancel = true; };
  }, [question, inputRef]);

  return (
    <section className={styles.stage} aria-labelledby="ask-title">
      <h1 id="ask-title" className="visually-hidden" tabIndex={-1}>问卦</h1>
      <form className={styles.askForm} onSubmit={props.onSubmit} noValidate>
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
            aria-invalid={invalid === "date"}
            aria-describedby={invalid === "date" ? "ask-error" : undefined}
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
            选择日期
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
        <label className={styles.qLabel} htmlFor="question">问什么</label>
        <div className={styles.askRow}>
          <textarea
            id="question"
            ref={inputRef}
            value={question}
            onChange={(event) => props.onQuestionChange(event.target.value)}
            onCompositionStart={() => { composing.current = true; }}
            onCompositionEnd={(event) => {
              composing.current = false;
              props.onQuestionChange(event.currentTarget.value);
              applyQuestionField(event.currentTarget, false);
            }}
            placeholder="例如：我明天的面试"
            rows={1}
            maxLength={1200}
            aria-invalid={invalid === "question"}
            aria-describedby={invalid === "question" ? "ask-error" : undefined}
          />
          <button type="submit" className={styles.cast}>起卦</button>
        </div>
        {error && <p id="ask-error" className={styles.error} role="alert">{error}</p>}
        <div className={styles.index} aria-label="示例问题">
          {EXAMPLES.map((example, index) => (
            <button key={example} type="button" onClick={() => props.onQuestionChange(example)}>
              <span>0{index + 1}</span>{example}
            </button>
          ))}
        </div>
        {props.readingMode && <p className={styles.ritualNote}>{props.readingMode}</p>}
      </form>
      <figure className={styles.companion}>
        <img src={ORACLE_PORTRAIT_SRC} width={864} height={1152} alt="蓝袍猫道士坐姿，身旁有签筒、铜钱与竹签。原创示例插画。" />
        <figcaption>
          <details>
            <summary>素材说明</summary>
            <p>模型生成，不是手绘。</p>
          </details>
        </figcaption>
      </figure>
    </section>
  );
}
