"use client";

import { useEffect, useRef, useState, type FormEvent } from "react";
import { AskForm } from "@/components/ask-form";
import { HistoryPanel } from "@/components/history-panel";
import { SettingsPanel } from "@/components/settings-panel";
import { ReadingView } from "@/components/reading-view";
import { RitualStage } from "@/components/ritual-stage";
import { DEFAULT_CONFIG, loadHistory, loadModelConfigs, saveHistory, saveModelConfigs } from "@/lib/client";
import { DEMO_VERSION } from "@/lib/demo-reading";
import { modelReading } from "@/lib/model-reading";
import {
  historyNotice,
  localReading,
  normalizeDateInput,
  normalizeModelDateInput,
  normalizeQuestion,
} from "@/lib/local-session";
import { beijingDate } from "@/lib/ritual/astro";
import { createDraw } from "@/lib/ritual/draw";
import type { ModelConfig, Reading } from "@/lib/types";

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
  const [configs, setConfigs] = useState<ModelConfig[]>([{ ...DEFAULT_CONFIG }]);
  const [configNotice, setConfigNotice] = useState("");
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
  const modelRef = useRef<ModelConfig | null>(null);
  const abortRef = useRef<AbortController | null>(null);
  const active = configs[0] ?? DEFAULT_CONFIG;
  readingRef.current = reading;

  useEffect(() => {
    const history = loadHistory();
    recordsRef.current = history;
    setRecords(history);
    setConfigs(loadModelConfigs());
    return () => {
      abortRef.current?.abort();
      abortRef.current = null;
      modelRef.current = null;
    };
  }, []);

  function applyConfigs(next: ModelConfig[]) {
    setConfigs(next);
    setConfigNotice(saveModelConfigs(next)
      ? `已保存并使用「${next[0]?.name ?? "本地示例"}」。${!next[0]?.apiKey ? "未填写 Key，问卦使用本地示例。" : !next[0].rememberKey ? "Key 仅保留在本次会话，刷新后需重填。" : "Key 已保存在本浏览器。"}`
      : "本次会话中可以使用，浏览器未能保存配置；刷新后需重新填写。");
  }

  function saveConfig(config: ModelConfig) {
    if (busy || pending.current) return;
    applyConfigs([config, ...configs.filter((item) => item.id !== config.id)].slice(0, 12));
  }

  function selectConfig(id: string) {
    if (busy || pending.current) return;
    const selected = configs.find((item) => item.id === id);
    if (selected) applyConfigs([selected, ...configs.filter((item) => item.id !== id)]);
  }

  function removeConfig(id: string) {
    if (busy || pending.current) return;
    const next = configs.filter((item) => item.id !== id);
    applyConfigs(next.length ? next : [{ ...DEFAULT_CONFIG }]);
  }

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
    const when = active.apiKey.trim() ? normalizeModelDateInput(date) : normalizeDateInput(date);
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
    const selectedModel = active.apiKey.trim() ? { ...active } : null;
    modelRef.current = selectedModel;
    const item: Reading = {
      id: crypto.randomUUID(),
      question: asked.question,
      ...(when.date ? { date: when.date } : {}),
      draw,
      content: "",
      createdAt,
      modelName: selectedModel?.name ?? DEMO_VERSION,
      isDemo: !selectedModel,
    };
    setReading(item);
    setTab("oracle");
    setStage("ritual");
    setBusy(true);
  }

  async function finishRitual() {
    const current = readingRef.current;
    const draw = current?.draw;
    if (!current || !draw) {
      pending.current = false;
      setBusy(false);
      setReading(null);
      setStage("ask");
      setError("这一卦没有完成，请再起一次。");
      setInvalid("question");
      return;
    }
    if (!current.isDemo && modelRef.current) {
      const controller = new AbortController();
      abortRef.current = controller;
      setStage("read");
      focusHeading();
      const outcome = await modelReading({
        reading: current,
        config: modelRef.current,
        signal: controller.signal,
        onUpdate: (item) => { if (abortRef.current === controller) setReading(item); },
      });
      // Unmount cancels the request; do not update an abandoned page.
      if (abortRef.current !== controller) return;
      if (outcome.reading) {
        setReading(outcome.reading);
        keepReading(outcome.reading);
      } else {
        setReading(null);
        setStage("ask");
        requestAnimationFrame(() => inputRef.current?.focus());
      }
      setError(outcome.error);
      setBusy(false);
      pending.current = false;
      abortRef.current = null;
      modelRef.current = null;
      return;
    }
    pending.current = false;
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
    keepReading(complete);
    setBusy(false);
    setStage("read");
    focusHeading();
  }

  function keepReading(complete: Reading) {
    const saved = saveHistory([complete, ...recordsRef.current.filter((record) => record.id !== complete.id)]);
    if (saved) {
      const next = loadHistory();
      recordsRef.current = next;
      setRecords(next);
    }
    setWarning(historyNotice(saved));
  }

  function stopRitual() {
    pending.current = false;
    modelRef.current = null;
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
            readingMode={active.apiKey.trim()
              ? `当前使用：${active.name} · ${active.model}`
              : "当前为本地示例，未调用模型。到「请神」填写 Key 后可获取模型解读。"}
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
          <ReadingView reading={reading} warning={warning} busy={busy} error={error} onStop={() => abortRef.current?.abort()} />
        )}
        {tab === "settings" && (
          <SettingsPanel
            configs={configs}
            activeId={active.id}
            onSelect={selectConfig}
            onSave={saveConfig}
            onRemove={removeConfig}
            onBack={backToAsk}
            notice={configNotice}
            busy={busy}
          />
        )}
        {tab === "history" && (
          <HistoryPanel records={records} onOpen={openRecord} />
        )}
      </main>
      <footer className="site-footer">
        <p>仅供娱乐 · 不预测真实未来</p>
      </footer>
    </div>
  );
}
