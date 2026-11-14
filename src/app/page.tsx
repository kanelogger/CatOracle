"use client";

import { useEffect, useRef, useState, type FormEvent } from "react";
import { AskForm } from "@/components/ask-form";
import { HistoryPanel } from "@/components/history-panel";
import { LocalSettings } from "@/components/local-settings";
import { ReadingView } from "@/components/reading-view";
import { RitualStage } from "@/components/ritual-stage";
import { loadHistory, saveHistory } from "@/lib/client";
import { DEMO_VERSION } from "@/lib/demo-reading";
import {
  historyNotice,
  localReading,
  normalizeDateInput,
  normalizeQuestion,
} from "@/lib/local-session";
import { beijingDate } from "@/lib/ritual/astro";
import { createDraw } from "@/lib/ritual/draw";
import type { Reading } from "@/lib/types";

type Tab = "oracle" | "history" | "settings";
type Stage = "ask" | "ritual" | "read";

function focusHeading() {
  requestAnimationFrame(() => {
    document.querySelector<HTMLElement>("#main h1")?.focus({ preventScroll: true });
    window.scrollTo({ top: 0, behavior: "instant" });
  });
}

export default function Home() {
  const [tab, setTab] = useState<Tab>("oracle");
  const [stage, setStage] = useState<Stage>("ask");
  const [records, setRecords] = useState<Reading[]>([]);
  const [question, setQuestion] = useState("");
  const [date, setDate] = useState("");
  const [reading, setReading] = useState<Reading | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [invalid, setInvalid] = useState<"" | "question" | "date">("");
  const [warning, setWarning] = useState("");
  const inputRef = useRef<HTMLTextAreaElement>(null);
  const recordsRef = useRef<Reading[]>([]);
  const readingRef = useRef<Reading | null>(null);
  const pending = useRef(false);
  readingRef.current = reading;

  useEffect(() => {
    const history = loadHistory();
    recordsRef.current = history;
    setRecords(history);
  }, []);

  function navigate(next: Tab) {
    if (busy || pending.current) return;
    setTab(next);
    if (next === "oracle") {
      setStage("ask");
      setError("");
      setInvalid("");
      setWarning("");
    }
    focusHeading();
  }

  function backToAsk() {
    if (busy || pending.current) return;
    setTab("oracle");
    setStage("ask");
    setError("");
    setInvalid("");
    setWarning("");
    requestAnimationFrame(() => inputRef.current?.focus());
  }

  function ask(event: FormEvent) {
    event.preventDefault();
    if (pending.current || busy) return;
    const asked = normalizeQuestion(question);
    if (!asked.ok) {
      setError(asked.error);
      setInvalid("question");
      inputRef.current?.focus();
      return;
    }
    const when = normalizeDateInput(date);
    if (!when.ok) {
      setError(when.error);
      setInvalid("date");
      document.getElementById("date")?.focus();
      return;
    }
    pending.current = true;
    setQuestion(asked.question);
    setDate(when.date ?? "");
    setError("");
    setInvalid("");
    setWarning("");
    const createdAt = new Date().toISOString();
    const draw = createDraw(asked.question);
    const item: Reading = {
      id: crypto.randomUUID(),
      question: asked.question,
      ...(when.date ? { date: when.date } : {}),
      draw,
      content: "",
      createdAt,
      modelName: DEMO_VERSION,
      isDemo: true,
    };
    setReading(item);
    setTab("oracle");
    setStage("ritual");
    setBusy(true);
  }

  function finishRitual() {
    const current = readingRef.current;
    const draw = current?.draw;
    pending.current = false;
    if (!current?.isDemo || !draw) {
      setBusy(false);
      setReading(null);
      setStage("ask");
      setError("这一卦没有完成，请再起一次。");
      setInvalid("question");
      return;
    }
    let complete: Reading;
    try {
      complete = localReading({
        id: current.id,
        question: current.question,
        date: current.date,
        draw,
        createdAt: current.createdAt,
      });
    } catch {
      setBusy(false);
      setReading(null);
      setStage("ask");
      setWarning("");
      setError("这张示例签没有生成，请再起一卦。");
      setInvalid("question");
      return;
    }
    setReading(complete);
    const saved = saveHistory([complete, ...recordsRef.current.filter((record) => record.id !== complete.id)]);
    if (saved) {
      const next = loadHistory();
      recordsRef.current = next;
      setRecords(next);
    }
    setWarning(historyNotice(saved));
    setBusy(false);
    setStage("read");
    focusHeading();
  }

  function stopRitual() {
    pending.current = false;
    setBusy(false);
    setReading(null);
    setStage("ask");
    setWarning("");
    setError("");
    setInvalid("");
    requestAnimationFrame(() => inputRef.current?.focus());
  }

  function openRecord(record: Reading) {
    if (busy || pending.current) return;
    setReading(record);
    setQuestion(record.question);
    setDate(record.date ?? "");
    setError("");
    setInvalid("");
    setWarning("");
    setTab("oracle");
    setStage("read");
    focusHeading();
  }

  return (
    <div className="app-shell">
      <a className="skip-link" href="#main">跳到主要内容</a>
      <header className="site-header">
        <button className="brand" type="button" onClick={backToAsk} disabled={busy} aria-label="喵玄子，回到问卦">
          <span>喵玄子</span>
        </button>
        <nav aria-label="主导航">
          {([["oracle", "问卦"], ["history", "签匣"], ["settings", "请神"]] as const).map(([key, label]) => (
            <button
              key={key}
              type="button"
              className={tab === key ? "nav-item active" : "nav-item"}
              aria-current={tab === key ? "page" : undefined}
              onClick={() => navigate(key)}
              disabled={busy}
            >
              {label}
            </button>
          ))}
        </nav>
      </header>
      <main id="main">
        {tab === "oracle" && stage === "ask" && (
          <AskForm
            question={question}
            date={date}
            error={error}
            invalid={invalid}
            inputRef={inputRef}
            onQuestionChange={(value) => {
              setQuestion(value);
              setError("");
              setInvalid("");
            }}
            onDateChange={(value) => {
              setDate(value);
              setError("");
              setInvalid("");
            }}
            onSubmit={ask}
          />
        )}
        {tab === "oracle" && stage === "ritual" && reading?.draw && (
          <RitualStage
            question={reading.question}
            draw={reading.draw}
            targetDate={reading.date ?? beijingDate(new Date(reading.createdAt))}
            onDone={finishRitual}
            onStop={stopRitual}
          />
        )}
        {tab === "oracle" && stage === "read" && reading && (
          <ReadingView reading={reading} warning={warning} />
        )}
        {tab === "settings" && <LocalSettings />}
        {tab === "history" && (
          <HistoryPanel records={records} onOpen={openRecord} />
        )}
      </main>
      <footer className="site-footer">
        <p>示例 · 未调用模型 · 仅供娱乐</p>
      </footer>
    </div>
  );
}
