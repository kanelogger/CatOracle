"use client";

import { useEffect, useRef, useState, type FormEvent } from "react";
import { ExternalLink, X } from "lucide-react";
import { AskForm } from "@/components/ask-form";
import { HistoryPanel } from "@/components/history-panel";
import { ReadingView } from "@/components/reading-view";
import { RitualStage } from "@/components/ritual-stage";
import { SettingsPanel } from "@/components/settings-panel";
import {
  DEFAULT_CONFIG, clearHistory, loadHistory, loadModelConfigs, saveHistory, saveModelConfigs, streamOracle,
} from "@/lib/client";
import { DEMO_QUESTION } from "@/lib/demo";
import { DEMO_LABEL, DEMO_VERSION, demoReadingFromDraw } from "@/lib/demo-reading";
import { parseFinalReading, readingToMarkdown } from "@/lib/reading-schema";
import { beijingDate } from "@/lib/ritual/astro";
import { createDraw, describeDraw, drawSummary } from "@/lib/ritual/draw";
import type { ModelConfig, Reading } from "@/lib/types";

type Tab = "oracle" | "history" | "settings";
type Stage = "ask" | "ritual" | "read";

function focusHeading() {
  requestAnimationFrame(() => {
    document.querySelector<HTMLElement>("#main h1")?.focus({ preventScroll: true });
    window.scrollTo({ top: 0, behavior: "instant" });
  });
}

function toMarkdown(reading: Reading): string {
  const body = reading.result ? readingToMarkdown(reading.result) : reading.content;
  const draw = reading.draw
    ? `\n\n---\n本次作法\n\n${drawSummary(describeDraw(reading.draw, reading.date ?? beijingDate(new Date(reading.createdAt))))
        .split("\n").map((line) => `- ${line}`).join("\n")}`
    : "";
  return `# ${reading.question}${reading.date ? `（${reading.date}）` : ""}\n\n${reading.isDemo ? `> ${DEMO_LABEL}。${DEMO_VERSION}。\n\n` : ""}${body}${draw}\n\n---\nCatOracle 喵玄子 · 猫咪只负责脑洞，现实请交给事实。仅供娱乐。`;
}

export default function Home() {
  const [tab, setTab] = useState<Tab>("oracle");
  const [stage, setStage] = useState<Stage>("ask");
  const [configs, setConfigs] = useState<ModelConfig[]>([{ ...DEFAULT_CONFIG }]);
  const [activeId, setActiveId] = useState(DEFAULT_CONFIG.id);
  const [records, setRecords] = useState<Reading[]>([]);
  const [question, setQuestion] = useState("");
  const [date, setDate] = useState("");
  const [reading, setReading] = useState<Reading | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [copied, setCopied] = useState(false);
  const abortRef = useRef<AbortController | null>(null);
  const inputRef = useRef<HTMLTextAreaElement>(null);
  const recordsRef = useRef<Reading[]>([]);
  const readingRef = useRef<Reading | null>(null);
  const copyTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const active = configs.find((config) => config.id === activeId) ?? configs[0] ?? DEFAULT_CONFIG;
  readingRef.current = reading;

  useEffect(() => {
    const saved = loadModelConfigs();
    const history = loadHistory();
    setConfigs(saved);
    setActiveId(saved[0]?.id ?? DEFAULT_CONFIG.id);
    setRecords(history);
    recordsRef.current = history;
    return () => {
      abortRef.current?.abort();
      if (copyTimer.current) clearTimeout(copyTimer.current);
    };
  }, []);

  function navigate(next: Tab) {
    if (busy) return;
    setTab(next);
    focusHeading();
  }

  function backToAsk(clear = false) {
    if (busy) return;
    setTab("oracle");
    setStage("ask");
    setError("");
    setCopied(false);
    if (clear) {
      setQuestion("");
      setDate("");
      setReading(null);
    }
    requestAnimationFrame(() => inputRef.current?.focus());
  }

  function keepReading(item: Reading) {
    const next = [item, ...recordsRef.current.filter((record) => record.id !== item.id)].slice(0, 20);
    recordsRef.current = next;
    setRecords(next);
    if (!saveHistory(next)) setNotice("浏览器未能保存签匣，这张签文仍可复制或下载。");
  }

  async function ask(event: FormEvent) {
    event.preventDefault();
    if (busy) return;
    setNotice("");
    setError("");
    const trimmed = question.trim();
    if (!trimmed) {
      setError("先写下想问谁、问什么。");
      inputRef.current?.focus();
      return;
    }
    if (trimmed.length > 1200) {
      setError("问题最多 1200 字。");
      inputRef.current?.focus();
      return;
    }
    if (!active.apiKey.trim()) {
      beginDemo(trimmed, date);
      return;
    }
    const controller = new AbortController();
    abortRef.current = controller;
    const item: Reading = {
      id: crypto.randomUUID(), question: trimmed, date: date || undefined, draw: createDraw(trimmed),
      content: "", createdAt: new Date().toISOString(), modelName: active.name,
    };
    setReading(item);
    setStage("ritual");
    setBusy(true);
    setCopied(false);
    focusHeading();
    let content = "";
    try {
      const result = await streamOracle({
        question: item.question, date: item.date, draw: item.draw!, config: { ...active }, signal: controller.signal,
        onDelta: (chunk) => {
          content += chunk;
          setReading({ ...item, content });
        },
      });
      const parsed = parseFinalReading(content);
      const complete: Reading = { ...item, content, ...(parsed ? { result: parsed } : {}) };
      setReading(complete);
      keepReading(complete);
      if (result.finishReason === "length") setError("签文写到了模型的输出上限，可能不完整。");
      else if (!parsed) setError("模型没有按签文格式回答，下面是它的原文。换个模型通常会好一些。");
    } catch (cause) {
      const stopped = controller.signal.aborted;
      if (content) {
        const parsed = parseFinalReading(content);
        const partial: Reading = { ...item, content, interrupted: true, ...(parsed ? { result: parsed } : {}) };
        setReading(partial);
        keepReading(partial);
        setStage("read");
      } else {
        setReading(null);
        setStage("ask");
      }
      setError(stopped
        ? `已停笔。${content ? "收到的部分已保留。" : "可以修改问题后再问。"}`
        : cause instanceof Error ? cause.message : "模型暂时没有回应，请稍后再试。");
    } finally {
      setBusy(false);
      abortRef.current = null;
    }
  }

  function beginDemo(trimmed: string, dateValue: string) {
    const item: Reading = {
      id: crypto.randomUUID(),
      question: trimmed,
      date: dateValue || undefined,
      draw: createDraw(trimmed),
      content: "",
      createdAt: new Date().toISOString(),
      modelName: DEMO_VERSION,
      isDemo: true,
    };
    setNotice("");
    setError("");
    setCopied(false);
    setReading(item);
    setTab("oracle");
    setStage("ritual");
    setBusy(true);
    focusHeading();
  }

  function finishRitual() {
    const current = readingRef.current;
    if (current?.isDemo && current.draw) {
      const target = current.date ?? beijingDate(new Date(current.createdAt));
      const result = demoReadingFromDraw(current.question, current.draw, target);
      const complete: Reading = { ...current, result, content: JSON.stringify(result) };
      setReading(complete);
      keepReading(complete);
      setBusy(false);
      setStage("read");
      focusHeading();
      return;
    }
    setStage("read");
    focusHeading();
  }

  function stopRitual() {
    if (readingRef.current?.isDemo) {
      setBusy(false);
      setReading(null);
      setStage("ask");
      setError("");
      return;
    }
    abortRef.current?.abort();
  }

  function showDemo() {
    if (busy) return;
    const trimmed = question.trim() || DEMO_QUESTION;
    setQuestion(trimmed);
    beginDemo(trimmed, date);
  }

  function openRecord(record: Reading) {
    if (busy) return;
    setReading(record);
    setQuestion(record.question);
    setDate(record.date ?? "");
    setError("");
    setCopied(false);
    setTab("oracle");
    setStage("read");
    focusHeading();
  }

  function saveConfig(config: ModelConfig) {
    const next = configs.some((item) => item.id === config.id)
      ? configs.map((item) => (item.id === config.id ? config : item))
      : [...configs, config];
    setConfigs(next);
    setActiveId(config.id);
    setNotice(saveModelConfigs(next)
      ? config.rememberKey ? "已保存，Key 记在本浏览器里。" : "已保存。Key 只在本次会话有效，刷新后需重新填写。"
      : "配置在本次会话可用，但浏览器未能保存。");
  }

  function removeConfig(id: string) {
    const next = configs.filter((config) => config.id !== id);
    const safe = next.length ? next : [{ ...DEFAULT_CONFIG }];
    setConfigs(safe);
    setActiveId(safe[0].id);
    setNotice(saveModelConfigs(safe) ? "已移除配置和它的 Key。" : "已在本次会话移除，但浏览器存储更新失败。");
  }

  function clearRecords() {
    if (busy || !clearHistory()) return false;
    recordsRef.current = [];
    setRecords([]);
    return true;
  }

  async function copyReading() {
    if (!reading?.content || busy) return;
    try {
      await navigator.clipboard.writeText(toMarkdown(reading));
      setCopied(true);
      if (copyTimer.current) clearTimeout(copyTimer.current);
      copyTimer.current = setTimeout(() => setCopied(false), 2200);
    } catch {
      setNotice("复制失败，请改用「下载」。");
    }
  }

  function downloadReading() {
    if (!reading?.content || busy) return;
    const url = URL.createObjectURL(new Blob([toMarkdown(reading)], { type: "text/markdown;charset=utf-8" }));
    const link = document.createElement("a");
    link.href = url;
    link.download = `CatOracle-${reading.createdAt.slice(0, 10)}.md`;
    link.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  return (
    <div className="app-shell">
      <a className="skip-link" href="#main">跳到主要内容</a>
      <header className="site-header">
        <button className="brand" type="button" onClick={() => backToAsk()} disabled={busy} aria-label="喵玄子 CatOracle，回到问卦">
          <span>喵玄子</span><small>CatOracle</small><span className="demo-badge">{DEMO_VERSION}</span>
        </button>
        <nav aria-label="主导航">
          {([["oracle", "问卦"], ["history", "签匣"], ["settings", "请神"]] as const).map(([key, label]) => (
            <button key={key} type="button" className={tab === key ? "nav-item active" : "nav-item"}
              aria-current={tab === key ? "page" : undefined} onClick={() => navigate(key)} disabled={busy}>{label}</button>
          ))}
        </nav>
      </header>
      {notice && (
        <div className="notice" role="status">
          <span>{notice}</span>
          <button type="button" onClick={() => setNotice("")} aria-label="关闭提示"><X size={18} aria-hidden="true" /></button>
        </div>
      )}
      <main id="main">
        {tab === "oracle" && stage === "ask" && (
          <AskForm question={question} date={date} error={error} configs={configs} activeId={activeId} active={active}
            inputRef={inputRef} onQuestionChange={(value) => { setQuestion(value); setError(""); }}
            onDateChange={(value) => { setDate(value); setError(""); }} onSelectModel={setActiveId}
            onSettings={() => navigate("settings")} onSubmit={ask} onDemo={showDemo} />
        )}
        {tab === "oracle" && stage === "ritual" && reading?.draw && (
          <RitualStage question={reading.question} draw={reading.draw} targetDate={reading.date ?? beijingDate()}
            waiting={busy && !reading.content.trim() && !reading.isDemo} onDone={finishRitual}
            onStop={stopRitual} />
        )}
        {tab === "oracle" && stage === "read" && reading && (
          <ReadingView reading={reading} busy={busy} error={error} copied={copied} onCopy={copyReading}
            onDownload={downloadReading} onStop={() => abortRef.current?.abort()} onEdit={() => backToAsk()}
            onNew={() => backToAsk(true)} onNotice={setNotice} />
        )}
        {tab === "settings" && (
          <SettingsPanel configs={configs} activeId={activeId} onSelect={setActiveId}
            onSave={saveConfig} onRemove={removeConfig} onBack={() => backToAsk()} busy={busy} />
        )}
        {tab === "history" && (
          <HistoryPanel records={records} busy={busy} onOpen={openRecord} onClear={clearRecords} onBack={() => backToAsk()} />
        )}
      </main>
      <footer className="site-footer">
        <div><span>猫签 · 铜钱 · 塔罗，一只猫的夜观星象。</span><small>紫微斗数 · 奇门遁甲 · 梅花易数 · 占星术 · 塔罗牌</small></div>
        <div className="footer-links">
          <span>猫言猫语，仅供娱乐。</span>
          <a href="https://github.com/kanelogger/CatOracle" target="_blank" rel="noopener noreferrer">开源项目 <ExternalLink size={13} aria-hidden="true" /></a>
        </div>
      </footer>
    </div>
  );
}
