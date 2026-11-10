"use client";

import { useEffect, useRef, useState, type FormEvent } from "react";
import {
  ArrowLeft,
  ArrowRight,
  BookOpen,
  CalendarDays,
  Cat,
  Check,
  ChevronDown,
  CircleHelp,
  Copy,
  Download,
  ExternalLink,
  Eye,
  EyeOff,
  History,
  KeyRound,
  LoaderCircle,
  Moon,
  Plus,
  Settings2,
  ShieldCheck,
  Sparkles,
  Square,
  Trash2,
  WandSparkles,
  X,
} from "lucide-react";
import ReactMarkdown from "react-markdown";
import {
  DEFAULT_CONFIG,
  loadModelConfigs,
  saveModelConfigs,
  loadHistory,
  saveHistory,
  clearHistory,
  streamOracle,
  testConnection,
} from "@/lib/client";
import { DEMO_QUESTION, DEMO_READING } from "@/lib/demo";
import type { ModelConfig, Reading } from "@/lib/types";

type Tab = "oracle" | "history" | "settings";
const methods = [
  ["紫微斗数", "望一望星"],
  ["奇门遁甲", "借一阵风"],
  ["梅花易数", "听一声响"],
  ["占星术", "走一段轨道"],
  ["塔罗牌", "翻一张心事"],
];
const examples = [
  "这周适合开始一个新计划吗？",
  "明天的面试会顺利吗？",
  "最近会遇到有趣的人吗？",
];

function prettyDate(date: string) {
  const parsed = new Date(date);
  return Number.isNaN(parsed.getTime())
    ? "刚刚"
    : new Intl.DateTimeFormat("zh-CN", {
        month: "long",
        day: "numeric",
        hour: "2-digit",
        minute: "2-digit",
      }).format(parsed);
}

export default function Home() {
  const [tab, setTab] = useState<Tab>("oracle");
  const [configs, setConfigs] = useState<ModelConfig[]>([
    { ...DEFAULT_CONFIG },
  ]);
  const [activeId, setActiveId] = useState(DEFAULT_CONFIG.id);
  const [records, setRecords] = useState<Reading[]>([]);
  const [question, setQuestion] = useState("");
  const [date, setDate] = useState("");
  const [reading, setReading] = useState<Reading | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [copied, setCopied] = useState(false);
  const [clearConfirm, setClearConfirm] = useState(false);
  const abortRef = useRef<AbortController | null>(null);
  const inputRef = useRef<HTMLTextAreaElement>(null);
  const resultRef = useRef<HTMLElement>(null);
  const active =
    configs.find((c) => c.id === activeId) ?? configs[0] ?? DEFAULT_CONFIG;

  useEffect(() => {
    const saved = loadModelConfigs();
    setConfigs(saved);
    setActiveId(saved[0]?.id ?? DEFAULT_CONFIG.id);
    setRecords(loadHistory());
    return () => abortRef.current?.abort();
  }, []);
  useEffect(() => {
    if (!notice) return;
    const timer = setTimeout(() => setNotice(""), 6000);
    return () => clearTimeout(timer);
  }, [notice]);
  useEffect(() => {
    if (!reading || busy) return;
    requestAnimationFrame(() =>
      resultRef.current?.scrollIntoView({
        behavior: matchMedia("(prefers-reduced-motion: reduce)").matches
          ? "instant"
          : "smooth",
        block: "start",
      }),
    );
  }, [reading?.id, busy]);

  const firstReply = reading?.content
    .split("\n")
    .map((line) => line.trim())
    .find((line) => line && !/^#{1,6}(?:\s|$)/.test(line))
    ?.replace(/[*_`>]/g, "")
    .slice(0, 54);

  function openLetter() {
    resultRef.current?.scrollIntoView({
      behavior: matchMedia("(prefers-reduced-motion: reduce)").matches
        ? "instant"
        : "smooth",
      block: "start",
    });
  }

  function keepReading(item: Reading) {
    setRecords((current) => {
      const next = [item, ...current.filter((r) => r.id !== item.id)].slice(
        0,
        20,
      );
      if (!saveHistory(next))
        setNotice("浏览器未能保存记录，这次解读仍可复制或下载。");
      return next;
    });
  }
  async function ask(event: FormEvent) {
    event.preventDefault();
    if (busy) return;
    setNotice("");
    setError("");
    if (!question.trim()) {
      setError("先写下一件想问猫咪的事吧。");
      inputRef.current?.focus();
      return;
    }
    if (!active.apiKey.trim()) {
      setNotice("先给猫咪接上模型：填写自己的 API Key，再回来开问。");
      setTab("settings");
      return;
    }
    const controller = new AbortController();
    abortRef.current = controller;
    setBusy(true);
    const item: Reading = {
      id: crypto.randomUUID(),
      question: question.trim(),
      date: date || undefined,
      content: "",
      createdAt: new Date().toISOString(),
      modelName: active.name,
    };
    setReading(item);
    let content = "";
    try {
      const result = await streamOracle({
        question: item.question,
        date: item.date,
        config: { ...active },
        signal: controller.signal,
        onDelta: (chunk) => {
          content += chunk;
          setReading({ ...item, content });
        },
      });
      const complete = { ...item, content };
      setReading(complete);
      keepReading(complete);
      if (result.finishReason === "length")
        setError(
          "这次解读达到了模型的输出长度上限。已保留收到的内容，可以缩短问题后再试。",
        );
    } catch (e) {
      const stopped = controller.signal.aborted;
      if (content) {
        const partial = { ...item, content, interrupted: true };
        setReading(partial);
        keepReading(partial);
      } else setReading(null);
      setError(
        stopped
          ? "已停止解读。" +
              (content ? "收到的内容已保留。" : "可以修改问题后再问。")
          : e instanceof Error
            ? e.message
            : "猫咪暂时没接通模型，请稍后再试。",
      );
    } finally {
      setBusy(false);
      abortRef.current = null;
    }
  }
  function showDemo() {
    setQuestion(DEMO_QUESTION);
    setDate("");
    setError("");
    setReading({
      id: crypto.randomUUID(),
      question: DEMO_QUESTION,
      content: DEMO_READING,
      createdAt: new Date().toISOString(),
      modelName: "预先编写的演示",
      isDemo: true,
    });
  }
  function saveConfig(config: ModelConfig) {
    const next = configs.some((c) => c.id === config.id)
      ? configs.map((c) => (c.id === config.id ? config : c))
      : [...configs, config];
    setConfigs(next);
    setActiveId(config.id);
    if (!saveModelConfigs(next))
      setNotice("当前会话可用，但浏览器未能保存配置。");
    else setNotice("配置已保存。API Key 仅在当前页面会话保留。");
  }
  function removeConfig(id: string) {
    const next = configs.filter((c) => c.id !== id);
    const safe = next.length ? next : [{ ...DEFAULT_CONFIG }];
    setConfigs(safe);
    setActiveId(safe[0].id);
    saveModelConfigs(safe);
    setNotice("已移除配置和当前会话中的密钥。");
  }
  async function copyReading() {
    if (!reading) return;
    try {
      await navigator.clipboard.writeText(
        `# ${reading.question}\n\n${reading.content}\n\n— CatOracle 猫咪解读，仅供娱乐${reading.isDemo ? " · 预写演示" : ""}`,
      );
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      setNotice("复制失败，请使用「下载」保存解读。");
    }
  }
  function downloadReading() {
    if (!reading) return;
    const blob = new Blob(
      [
        `# ${reading.question}\n\n${reading.isDemo ? "> 预先编写的演示，非模型生成。\n\n" : ""}${reading.content}\n\n---\nCatOracle · 猫咪解读，仅供娱乐。`,
      ],
      { type: "text/markdown;charset=utf-8" },
    );
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `CatOracle-${reading.createdAt.slice(0, 10)}.md`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  return (
    <div className="site-shell">
      <a className="skip-link" href="#main">
        跳到主要内容
      </a>
      <header className="site-header">
        <button
          className="brand"
          onClick={() => setTab("oracle")}
          aria-label="喵知未来首页"
        >
          <span className="brand-mark">
            <Cat size={25} />
          </span>
          <span>
            喵知未来<small>CatOracle</small>
          </span>
        </button>
        <nav aria-label="主导航">
          <button
            className={tab === "oracle" ? "nav-item active" : "nav-item"}
            aria-current={tab === "oracle" ? "page" : undefined}
            onClick={() => setTab("oracle")}
          >
            <Sparkles size={17} />
            问问猫
          </button>
          <button
            className={tab === "history" ? "nav-item active" : "nav-item"}
            aria-current={tab === "history" ? "page" : undefined}
            onClick={() => setTab("history")}
          >
            <History size={17} />
            爪印簿
          </button>
        </nav>
        <button
          className={
            tab === "settings" ? "settings-link selected" : "settings-link"
          }
          onClick={() => setTab("settings")}
          aria-label="模型配置"
        >
          <span
            className={active.apiKey ? "status-dot connected" : "status-dot"}
          />
          <span>模型配置</span>
          <Settings2 size={17} />
        </button>
      </header>
      {notice && (
        <div className="notice" role="status">
          <span>{notice}</span>
          <button onClick={() => setNotice("")} aria-label="关闭提示">
            <X size={16} />
          </button>
        </div>
      )}
      <main id="main">
        {tab === "oracle" && (
          <>
            <div className="oracle-layout">
              <section className="question-side" aria-labelledby="home-title">
                <h1 id="home-title">
                  未来有点玄，
                  <br />
                  先问问
                  <span className="cat-word">
                    猫
                    <svg viewBox="0 0 150 12" aria-hidden="true">
                      <path d="M3 7Q75-2 147 7" />
                    </svg>
                  </span>
                  。
                </h1>
                <p className="intro">
                  把没想明白的事，交给一只想得很开的猫。
                  <br className="desktop-break" />
                  五种古老灵感，一份不太正经的未来来信。
                </p>
                <form className="question-form" onSubmit={ask}>
                  <label htmlFor="question">
                    今天，想问点什么？<span>人、事、日子，都可以。</span>
                  </label>
                  <div className="question-box">
                    <textarea
                      id="question"
                      ref={inputRef}
                      value={question}
                      onChange={(e) => setQuestion(e.target.value)}
                      maxLength={1200}
                      disabled={busy}
                      placeholder="比如：我一直想做的那个计划，下个月适合开始吗？"
                      aria-describedby="question-hint"
                    />
                    <div className="input-bottom">
                      <span id="question-hint">想到什么，就写什么。</span>
                      <span>{question.length} / 1200</span>
                    </div>
                  </div>
                  <div className="example-list" aria-label="试试这些问题">
                    {examples.map((example, i) => (
                      <button
                        key={example}
                        type="button"
                        disabled={busy}
                        onClick={() => {
                          setQuestion(example);
                          inputRef.current?.focus();
                        }}
                      >
                        {["新计划", "工作运", "小期待"][i]}
                        <ArrowUpRightMini />
                      </button>
                    ))}
                  </div>
                  <div className="form-meta">
                    <label className="date-control" htmlFor="date">
                      <CalendarDays size={17} />
                      <span>想问的日子</span>
                      <input
                        id="date"
                        type="date"
                        value={date}
                        onChange={(e) => setDate(e.target.value)}
                        disabled={busy}
                        aria-label="想问的日子（可选）"
                      />
                      <span className="optional">可选 · 北京时间</span>
                    </label>
                  </div>
                  <div className="ask-row">
                    <button
                      type="submit"
                      className="primary-button"
                      disabled={busy}
                    >
                      {busy ? (
                        <>
                          <LoaderCircle className="spin" size={19} />
                          猫咪正在琢磨…
                        </>
                      ) : (
                        <>
                          <Sparkles size={19} />
                          请猫咪占一卦
                          <ArrowRight size={19} />
                        </>
                      )}
                    </button>
                    {busy ? (
                      <button
                        type="button"
                        className="text-button"
                        onClick={() => abortRef.current?.abort()}
                      >
                        <Square size={14} />
                        停止
                      </button>
                    ) : (
                      <button
                        type="button"
                        className="text-button"
                        onClick={showDemo}
                      >
                        先看一份示例
                        <ArrowRight size={15} />
                      </button>
                    )}
                  </div>
                  <div className="model-indicator">
                    <span
                      className={
                        active.apiKey ? "status-dot connected" : "status-dot"
                      }
                    />
                    {configs.length > 1 ? (
                      <select
                        aria-label="本次使用的模型"
                        value={activeId}
                        onChange={(e) => setActiveId(e.target.value)}
                        disabled={busy}
                      >
                        {configs.map((c) => (
                          <option key={c.id} value={c.id}>
                            {c.name}
                          </option>
                        ))}
                      </select>
                    ) : (
                      <span>{active.name}</span>
                    )}
                    <span className="indicator-separator">·</span>
                    <button type="button" onClick={() => setTab("settings")}>
                      {active.apiKey ? "已填写密钥" : "填入你的 API Key"}
                    </button>
                  </div>
                </form>
                {error && (
                  <div className="inline-message error" role="alert">
                    <CircleHelp size={18} />
                    <span>{error}</span>
                  </div>
                )}
              </section>
              <aside
                className={`fortune-side ${busy ? "is-reading" : ""}`}
                aria-label="猫咪签语"
              >
                <div className="fortune-orbit orbit-one" aria-hidden="true" />
                <div className="fortune-orbit orbit-two" aria-hidden="true" />
                <span className="float-star star-one" aria-hidden="true">
                  <Sparkles size={28} />
                </span>
                <span className="float-star star-two" aria-hidden="true">
                  <Sparkles size={18} />
                </span>
                <div className="fortune-ticket">
                  <div className="ticket-top">
                    <span>猫咪来信</span>
                    <Moon size={19} />
                    <span>拆开一点未来</span>
                  </div>
                  <div className="ticket-center">
                    <div className="cat-medallion">
                      <Cat size={58} strokeWidth={1.25} />
                    </div>
                    <p
                      className={`ticket-message ${firstReply ? "has-reply" : ""}`}
                    >
                      {firstReply ? (
                        firstReply
                      ) : busy ? (
                        <>
                          猫咪正在拨弄，
                          <br />
                          命运的线团。
                        </>
                      ) : (
                        <>
                          天机不可泄露，
                          <br />
                          但猫可以剧透。
                        </>
                      )}
                    </p>
                    <span className="ticket-caption">
                      {firstReply
                        ? "这是来信的第一句话。"
                        : busy
                          ? "稍等一会儿，灵感马上来。"
                          : "好奇心，可以有九条命。"}
                    </span>
                  </div>
                  <div className="ticket-perforation" />
                  <div className="ticket-bottom">
                    <span>今日值班</span>
                    {firstReply ? (
                      <button className="open-letter" onClick={openLetter}>
                        展开这封来信 <ArrowRight size={14} />
                      </button>
                    ) : (
                      <strong>一只略懂玄学的猫</strong>
                    )}
                    <span className="paw-mark">
                      <Cat size={24} />
                    </span>
                  </div>
                </div>
                <p className="fortune-note">宇宙很忙，猫咪有空。</p>
              </aside>
            </div>
            <section
              className="methods-section"
              aria-labelledby="methods-title"
            >
              <div className="methods-heading">
                <h2 id="methods-title">五路灵感，一起开喵。</h2>
                <p>不必选流派，猫咪会综合解读。</p>
              </div>
              <div className="methods-list">
                {methods.map(([name, caption], i) => (
                  <div key={name}>
                    <span className="method-symbol" aria-hidden="true">
                      {i === 0 ? (
                        <Sparkles />
                      ) : i === 1 ? (
                        <WandSparkles />
                      ) : i === 2 ? (
                        <BookOpen />
                      ) : i === 3 ? (
                        <Moon />
                      ) : (
                        <Cat />
                      )}
                    </span>
                    <strong>{name}</strong>
                    <span>{caption}</span>
                  </div>
                ))}
              </div>
            </section>
            {reading && (
              <section
                className="reading-section"
                ref={resultRef}
                tabIndex={-1}
                aria-labelledby="reading-title"
              >
                <div className="reading-topline">
                  <span className="reading-cat">
                    <Cat size={20} />
                    猫咪回信了
                  </span>
                  <span>
                    {reading.isDemo
                      ? "预写演示 · 未调用模型"
                      : reading.interrupted
                        ? "已中断 · 部分内容"
                        : busy
                          ? "正在解读"
                          : "解读完成"}
                  </span>
                </div>
                <h2 id="reading-title">{reading.question}</h2>
                <div className="reading-meta">
                  {reading.modelName}
                  {reading.date && ` · 问及 ${reading.date}`}
                  <span> · {prettyDate(reading.createdAt)}</span>
                </div>
                {reading.isDemo && (
                  <p className="demo-label">
                    这是一份预先编写的体验示例。配置模型后，猫咪才会为你的问题现场解读。
                  </p>
                )}
                <div className="reading-prose" aria-busy={busy}>
                  {reading.content ? (
                    <ReactMarkdown
                      skipHtml
                      components={{
                        a: ({ children, href }) => (
                          <a href={href} target="_blank" rel="noreferrer">
                            {children}
                          </a>
                        ),
                      }}
                    >
                      {reading.content}
                    </ReactMarkdown>
                  ) : (
                    <div className="reading-loading" role="status">
                      <LoaderCircle className="spin" size={24} />
                      <p>
                        猫咪正在拨弄命运的线团…
                        <small>不同模型的回应时间可能不同。</small>
                      </p>
                    </div>
                  )}
                </div>
                {busy && reading.content && (
                  <span className="stream-caret" aria-label="解读生成中" />
                )}
                <div className="reading-actions">
                  <span>签语收好，主意自己拿。</span>
                  <div>
                    <button
                      className="secondary-button"
                      onClick={copyReading}
                      disabled={busy || !reading.content}
                    >
                      {copied ? <Check size={16} /> : <Copy size={16} />}{" "}
                      {copied ? "已复制" : "复制"}
                    </button>
                    <button
                      className="secondary-button"
                      onClick={downloadReading}
                      disabled={busy || !reading.content}
                    >
                      <Download size={16} />
                      下载
                    </button>
                  </div>
                </div>
              </section>
            )}
          </>
        )}
        {tab === "settings" && (
          <SettingsPanel
            configs={configs}
            activeId={activeId}
            onSelect={setActiveId}
            onSave={saveConfig}
            onRemove={removeConfig}
            onBack={() => setTab("oracle")}
          />
        )}
        {tab === "history" && (
          <section className="utility-page">
            <button className="back-link" onClick={() => setTab("oracle")}>
              <ArrowLeft size={16} />
              回去问猫
            </button>
            <div className="page-title-row">
              <div>
                <h1>爪印簿</h1>
                <p>猫咪说过的话，留在这里。最近 20 份，仅存在当前浏览器。</p>
              </div>
              {records.length > 0 && (
                <button
                  className="text-button danger"
                  onClick={() => setClearConfirm(true)}
                >
                  <Trash2 size={17} />
                  清空记录
                </button>
              )}
            </div>
            {clearConfirm && (
              <div className="inline-message confirmation">
                <span>清空后无法恢复，已下载的文件不受影响。</span>
                <button
                  onClick={() => {
                    if (clearHistory()) {
                      setRecords([]);
                      setClearConfirm(false);
                    } else setNotice("清空失败，请检查浏览器存储权限。");
                  }}
                  className="secondary-button danger"
                >
                  确认清空
                </button>
                <button
                  className="text-button"
                  onClick={() => setClearConfirm(false)}
                >
                  取消
                </button>
              </div>
            )}
            {records.length === 0 ? (
              <div className="empty-state">
                <div className="empty-icon">
                  <History size={34} />
                </div>
                <h2>第一枚爪印，等你来留。</h2>
                <p>完成一次解读后，它就会悄悄出现在这里。</p>
                <button
                  className="primary-button"
                  onClick={() => setTab("oracle")}
                >
                  去问问猫
                  <ArrowRight size={17} />
                </button>
              </div>
            ) : (
              <div className="history-list">
                {records.map((record) => (
                  <button
                    className="history-row"
                    disabled={busy}
                    key={record.id}
                    onClick={() => {
                      setReading(record);
                      setQuestion(record.question);
                      setDate(record.date ?? "");
                      setError("");
                      setTab("oracle");
                    }}
                  >
                    <span className="history-icon">
                      <BookOpen size={22} />
                    </span>
                    <span>
                      <strong>{record.question}</strong>
                      <small>
                        {prettyDate(record.createdAt)} · {record.modelName}
                        {record.interrupted ? " · 部分内容" : ""}
                      </small>
                    </span>
                    <ArrowRight size={20} />
                  </button>
                ))}
              </div>
            )}
          </section>
        )}
      </main>
      <footer className="site-footer">
        <div>
          <Cat size={19} />
          <span>猫言猫语，仅供娱乐。人生大事，还是听自己的。</span>
        </div>
        <a
          href="https://github.com/kanelogger/CatOracle"
          target="_blank"
          rel="noreferrer"
        >
          CatOracle · 开源项目
          <ExternalLink size={13} />
        </a>
      </footer>
    </div>
  );
}
function ArrowUpRightMini() {
  return (
    <svg
      width="12"
      height="12"
      viewBox="0 0 12 12"
      fill="none"
      aria-hidden="true"
    >
      <path d="M3 9 9 3M3 3h6v6" stroke="currentColor" strokeWidth="1.2" />
    </svg>
  );
}

function SettingsPanel({
  configs,
  activeId,
  onSelect,
  onSave,
  onRemove,
  onBack,
}: {
  configs: ModelConfig[];
  activeId: string;
  onSelect: (id: string) => void;
  onSave: (config: ModelConfig) => void;
  onRemove: (id: string) => void;
  onBack: () => void;
}) {
  const active =
    configs.find((c) => c.id === activeId) ?? configs[0] ?? DEFAULT_CONFIG;
  const [draft, setDraft] = useState<ModelConfig>({ ...active });
  const [visible, setVisible] = useState(false);
  const [testing, setTesting] = useState(false);
  const [message, setMessage] = useState("");
  const [testOk, setTestOk] = useState(false);
  const [removeConfirm, setRemoveConfirm] = useState(false);
  const controller = useRef<AbortController | null>(null);
  useEffect(() => {
    setDraft({ ...active });
    setMessage("");
    setVisible(false);
    setRemoveConfirm(false);
  }, [active]);
  useEffect(() => () => controller.current?.abort(), []);
  function update<K extends keyof ModelConfig>(key: K, value: ModelConfig[K]) {
    controller.current?.abort();
    setTesting(false);
    setDraft((current) => ({ ...current, [key]: value }));
    setMessage("");
  }
  function save(e: FormEvent) {
    e.preventDefault();
    if (!draft.name.trim() || !draft.baseUrl.trim() || !draft.model.trim()) {
      setMessage("请填写配置名称、服务地址和模型名。");
      setTestOk(false);
      return;
    }
    let url: URL;
    try {
      url = new URL(draft.baseUrl);
    } catch {
      setMessage("服务地址需要是完整的 HTTPS 地址。");
      setTestOk(false);
      return;
    }
    if (
      url.protocol !== "https:" ||
      url.username ||
      url.password ||
      url.search ||
      url.hash
    ) {
      setMessage("请使用不含账号、查询参数和片段的 HTTPS 服务地址。");
      setTestOk(false);
      return;
    }
    onSave({
      ...draft,
      name: draft.name.trim(),
      baseUrl: draft.baseUrl.trim().replace(/\/+$/, ""),
      model: draft.model.trim(),
      apiKey: draft.apiKey.trim(),
    });
    setTestOk(true);
    setMessage("配置已保存，可以回去问猫了。");
  }
  async function test() {
    if (testing) return;
    setMessage("");
    setTesting(true);
    controller.current = new AbortController();
    try {
      const result = await testConnection(draft, controller.current.signal);
      setTestOk(true);
      setMessage(result.message);
    } catch (e) {
      setTestOk(false);
      setMessage(e instanceof Error ? e.message : "连接失败，请检查配置。");
    } finally {
      setTesting(false);
    }
  }
  return (
    <section className="utility-page settings-page">
      <button className="back-link" onClick={onBack}>
        <ArrowLeft size={16} />
        回去问猫
      </button>
      <div className="page-title-row">
        <div>
          <h1>给猫咪接上灵感</h1>
          <p>使用你自己的模型服务。准备好 API Key，就能开问。</p>
        </div>
        <KeyRound className="page-decoration" size={40} strokeWidth={1.3} />
      </div>
      <div className="settings-layout">
        <aside className="config-sidebar">
          <h2>我的模型</h2>
          {configs.map((config) => (
            <button
              key={config.id}
              className={
                draft.id === config.id ? "config-item active" : "config-item"
              }
              onClick={() => {
                onSelect(config.id);
                setDraft({ ...config });
                setMessage("");
                setVisible(false);
                setRemoveConfirm(false);
              }}
              disabled={testing}
            >
              <span>
                <strong>{config.name}</strong>
                <small>{config.model}</small>
              </span>
              {draft.id === config.id && <Check size={16} />}
            </button>
          ))}
          <button
            className="add-config"
            disabled={testing}
            onClick={() => {
              setDraft({
                id: crypto.randomUUID(),
                name: "新模型",
                provider: "compatible",
                baseUrl: "https://api.openai.com/v1",
                model: "",
                apiKey: "",
              });
              setMessage("");
              setRemoveConfirm(false);
            }}
          >
            <Plus size={17} />
            添加模型
          </button>
          <div className="privacy-note">
            <ShieldCheck size={20} />
            <p>
              密钥只在当前页面会话保留，刷新后需要重新填写。请求通过本站服务端转发给你选择的模型服务。
            </p>
            <p>本站不保存密钥，也不把它写入占卜记录。</p>
          </div>
        </aside>
        <form className="settings-form" onSubmit={save}>
          <div className="form-grid">
            <label>
              配置名称
              <input
                value={draft.name}
                onChange={(e) => update("name", e.target.value)}
                maxLength={60}
                required
                placeholder="例如：我的 DeepSeek"
              />
            </label>
            <label>
              接口类型
              <select
                value={draft.provider}
                onChange={(e) => {
                  const value = e.target.value as ModelConfig["provider"];
                  setDraft((current) => ({
                    ...current,
                    provider: value,
                    ...(value === "deepseek"
                      ? {
                          baseUrl: "https://api.deepseek.com",
                          model: "deepseek-flash",
                        }
                      : {}),
                  }));
                  setMessage("");
                }}
              >
                <option value="deepseek">DeepSeek</option>
                <option value="compatible">OpenAI 兼容接口</option>
              </select>
            </label>
          </div>
          <label>
            服务地址 <span className="field-description">Base URL</span>
            <input
              type="url"
              value={draft.baseUrl}
              onChange={(e) => update("baseUrl", e.target.value)}
              placeholder="https://api.deepseek.com"
              required
              autoComplete="off"
            />
            <small>填写接口基础地址，无需添加 /chat/completions。</small>
          </label>
          <label>
            模型名称 <span className="field-description">Model ID</span>
            <input
              value={draft.model}
              onChange={(e) => update("model", e.target.value)}
              placeholder="deepseek-flash"
              required
              maxLength={160}
              autoComplete="off"
            />
            <small>DeepSeek V4.1 Flash 对应的接口名称为 deepseek-flash。</small>
          </label>
          <label htmlFor="api-key">API Key</label>
          <div className="secret-input">
            <input
              id="api-key"
              type={visible ? "text" : "password"}
              value={draft.apiKey}
              onChange={(e) => update("apiKey", e.target.value)}
              placeholder="粘贴你的 API Key"
              autoComplete="off"
              spellCheck={false}
              maxLength={4096}
            />
            <button
              type="button"
              aria-label={visible ? "隐藏 API Key" : "显示 API Key"}
              onClick={() => setVisible(!visible)}
            >
              {visible ? <EyeOff size={19} /> : <Eye size={19} />}
            </button>
          </div>
          <p className="key-help">
            API 按模型服务商的规则计费。
            <a
              href="https://api-docs.deepseek.com/zh-cn/quick_start/pricing/"
              target="_blank"
              rel="noreferrer"
            >
              查看 DeepSeek 文档
              <ExternalLink size={12} />
            </a>
          </p>
          <details className="provider-help">
            <summary>
              可以接入哪些模型服务？
              <ChevronDown size={15} />
            </summary>
            <p>
              支持 DeepSeek、OpenAI、OpenRouter、硅基流动、阿里云百炼和 Gemini
              的 OpenAI
              兼容接口。使用其他服务时，部署者需先把可信域名加入服务端允许列表。
            </p>
            <p>「测试连接」会查询模型列表，不生成占卜内容。</p>
          </details>
          {message && (
            <div
              className={`inline-message ${testOk ? "success" : "error"}`}
              role="status"
            >
              {testOk ? <Check size={17} /> : <CircleHelp size={17} />}
              <span>{message}</span>
            </div>
          )}
          <div className="settings-actions">
            <button type="submit" className="primary-button" disabled={testing}>
              <Check size={17} />
              保存配置
            </button>
            <button
              type="button"
              className="secondary-button"
              onClick={test}
              disabled={testing || !draft.apiKey.trim() || !draft.model.trim()}
            >
              {testing ? (
                <LoaderCircle size={17} className="spin" />
              ) : (
                <WandSparkles size={17} />
              )}{" "}
              {testing ? "连接中…" : "测试连接"}
            </button>
          </div>
          {configs.some((c) => c.id === draft.id) && (
            <div className="remove-config">
              {removeConfirm ? (
                <>
                  <span>移除这份配置？</span>
                  <button
                    type="button"
                    className="text-button danger"
                    onClick={() => onRemove(draft.id)}
                  >
                    确认移除
                  </button>
                  <button
                    type="button"
                    className="text-button"
                    onClick={() => setRemoveConfirm(false)}
                  >
                    取消
                  </button>
                </>
              ) : (
                <button
                  type="button"
                  className="text-button danger"
                  onClick={() => setRemoveConfirm(true)}
                >
                  <Trash2 size={15} />
                  移除这份配置
                </button>
              )}
            </div>
          )}
        </form>
      </div>
    </section>
  );
}
