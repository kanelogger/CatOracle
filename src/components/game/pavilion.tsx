"use client";

import dynamic from "next/dynamic";
import { useEffect, useLayoutEffect, useRef, useState, type ReactNode } from "react";
import {
  Archive,
  BookOpen,
  Volume2,
  VolumeX,
  Settings2,
  X,
  RotateCcw,
  ChevronRight,
  ChevronDown,
  Check,
  Share2,
} from "lucide-react";
import { DEFAULT_CONFIG, loadModelConfigs, saveModelConfigs } from "@/lib/client";
import { historyNotice } from "@/lib/local-session";
import type { ModelConfig } from "@/lib/types";
import { explain, readVisits, saveVisit, streamVisit, type Method, type Outcome, type Visit } from "@/lib/game";
import { CoinReading } from "./coin-reading";
import { removeOldReadings } from "@/lib/game/history";
import { GAME_NAME } from "@/lib/game/identity";
import { atlasCards, meaningKeywords } from "@/lib/game/tarot-meanings";
import { fullName, readCoins, type CoinLine } from "@/lib/ritual/iching";
import { lotByNumber, lotInscription } from "@/lib/ritual/lots";
import { TAROT } from "@/lib/ritual/tarot";
import { BackButton } from "../back-button";
import { hosts, type Phase } from "./hosts";
import { counterOrigin, type PropOrigin } from "./approach";
import { TouchLight } from "./touch-light";
import { Room } from "./room";
import { Invitation, type Origin } from "./invitation";
import { PhysicalRitual, warmBamboo, warmCoins } from "./physical";
import { RevealedCard, TarotTable, type CardFlight } from "./tarot";
import { CardMeaning } from "./card-meaning";
import { LotReading } from "./lot-reading";
import { LotSeal } from "./lot-seal";
import { Ripples } from "./ripples";
import { Music } from "./music";
import { enableSound, foley, meow, quiet, releaseSound } from "./foley";
import s from "./pavilion.module.css";

const wait = () => (
  <p role="status" className={s.wait}>
    正在准备…
  </p>
);
const SettingsPanel = dynamic(() => import("../settings-panel").then((m) => m.SettingsPanel), {
  loading: wait,
  ssr: false,
});
const Atlas = dynamic(() => import("./atlas").then((m) => m.Atlas), { loading: wait, ssr: false });
const InsightDialog = dynamic(() => import("./insight").then((m) => m.InsightDialog), {
  ssr: false,
  loading: wait,
});
const Sky = dynamic(() => import("./sky").then((m) => m.Sky), { ssr: false });
const ShareModal = dynamic(() => import("./share-modal").then((m) => m.ShareModal), { ssr: false });
type Section = "settings" | "history" | "atlas" | "detail" | "meaning" | "help";

function Modal({ label, close, children }: { label: string; close: () => void; children: ReactNode }) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const el = ref.current!;
    el.showModal();
    return () => el.close();
  }, []);
  return (
    <dialog
      ref={ref}
      className={s.window}
      aria-label={label}
      onCancel={(e) => {
        if (e.target === e.currentTarget) {
          e.preventDefault();
          close();
        }
      }}
      onClick={(e) => {
        if (e.target === e.currentTarget) close();
      }}
    >
      <div className={s.paper}>
        <button className={s.close} aria-label="关闭" onClick={close}>
          <X size={22} />
        </button>
        {children}
      </div>
    </dialog>
  );
}
function titleOf(o: Outcome) {
  if (o.method === "lot") {
    const { grade } = lotByNumber(o.number)!;
    return lotInscription(o.number) + (grade ? " · " + grade + "签" : "");
  }
  if (o.method === "coins") {
    const c = readCoins(o.lines);
    return fullName(c.primary) + (c.resulting ? " → " + fullName(c.resulting) : "");
  }
  return TAROT[o.index].name + (o.reversed ? " · 逆位" : " · 正位");
}
function localLabel(method: Method) {
  return method === "tarot" ? "本地牌义" : method === "lot" ? "本地解签" : "本地解卦";
}

function localVisit(visit: Visit): Visit {
  const { question, outcome } = visit;
  return {
    ...visit,
    isDemo: true,
    modelName: localLabel(outcome.method),
    content: outcome.method === "tarot" ? "" : explain(question, outcome),
  };
}

function ArchiveList({ open }: { open: (record: Visit) => void }) {
  const [list] = useState(readVisits);
  return (
    <section className={s.archive}>
      <h2>签匣</h2>
      <p>最近的 20 次相遇，只留在这个浏览器里。</p>
      {!list.length && <p className={s.empty}>还没收到猫仙的回信。</p>}
      {list.map((v) => (
        <button data-visit="" key={v.id} onClick={() => open(v)}>
          <span>
            <b>{v.question}</b>
            <small>
              {hosts[v.outcome.method].name} · {titleOf(v.outcome)}　
              {new Date(v.createdAt).toLocaleDateString("zh-CN")}　{v.isDemo ? localLabel(v.outcome.method) : v.modelName}
              {v.partial ? " · 部分内容" : ""}
            </small>
          </span>
          <ChevronRight size={20} />
        </button>
      ))}
    </section>
  );
}

type Inspect = (passage?: number) => void;

// Animate just the selected stick or the six cast lines. A document-wide
// snapshot here would freeze the animated water and the arriving reading.
function landReading(landing: HTMLElement, origins: DOMRect[]) {
  if (!landing.animate || matchMedia("(prefers-reduced-motion: reduce)").matches) return;
  const slip = origins.length === 1;
  const targets = slip ? [landing] : Array.from(landing.querySelectorAll("i"));
  const rects = targets.map(node => node.getBoundingClientRect());
  const moves = targets.map((target, i) => {
    const from = origins[i], to = rects[i];
    const x = from.left - to.left + (from.width - to.width) / 2;
    const y = from.top - to.top + (from.height - to.height) / 2;
    const scale = slip ? Math.min(1.2, from.height / to.height) : from.width / to.width;
    const start = `translate(${x}px,${y}px) scale(${scale})`;
    return target.animate(slip ? [
      { transform: start, clipPath: "inset(0 44%)", opacity: .6 },
      { clipPath: "inset(0 0)", opacity: 1, offset: .72 },
      { transform: "none", clipPath: "inset(0 0)" },
    ] : [
      { transform: start },
      { transform: "none" },
    ], { duration: 480, delay: i * 23, easing: "cubic-bezier(.18,.7,.2,1)", fill: "backwards" });
  });
  return () => moves.forEach(move => move.cancel());
}

function ResultObject({ outcome: o, detail, flight, origins }: {
  outcome: Outcome; detail: Inspect; flight?: CardFlight; origins?: DOMRect[];
}) {
  const inspect = useRef<HTMLButtonElement>(null);
  const omen = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    if (origins && omen.current) return landReading(omen.current, origins);
  }, [origins]);
  useEffect(() => {
    // The last control on the table disappears when the result lands.
    inspect.current?.focus({ preventScroll: true });
  }, []);
  const controls = {
    ref: inspect,
    onClick(e: React.MouseEvent<HTMLButtonElement>) {
      const part = e.target instanceof Element && e.target.closest<HTMLElement>("[data-passage]");
      detail(part ? Number(part.dataset.passage) : undefined);
    },
    onKeyDown(e: React.KeyboardEvent<HTMLButtonElement>) {
      if (e.repeat && (e.key === "Enter" || e.key === " ")) e.preventDefault();
    },
  };
  if (o.method === "tarot")
    return (
      <button
        {...controls}
        className={s.readCard}
        aria-label={`查看牌义 · ${titleOf(o)}`}
      >
        <RevealedCard index={o.index} reversed={o.reversed} flight={flight} />
        <span>
          <BookOpen size={16} /> 查看牌义
        </span>
      </button>
    );
  if (o.method === "lot") {
    const item = lotByNumber(o.number)!;
    return (
      <div ref={omen} data-omen="" className={s.slip}>
        <small>{lotInscription(item.number)}</small>
        <div>
          {item.poem.map((line, i) => (
            <span key={i} data-verse="">{line}</span>
          ))}
        </div>
        {item.grade && <LotSeal level={item.level} grade={item.grade} />}
      </div>
    );
  }
  const cast = readCoins(o.lines);
  return (
    <button className={s.inspect} {...controls} aria-label="查看六次投掷">
      <div className={s.cast}>
        <strong>{fullName(cast.primary)}</strong>
        <div ref={omen} data-omen="" className={s.hex} aria-label="从下往上六次掷钱的结果">
          {o.lines.map((n, i) => (
            <div key={i} data-passage={i} data-yang={n % 2 === 1} data-active={n === 6 || n === 9}>
              <small>{["初", "二", "三", "四", "五", "上"][i]}爻</small>
              <i />
              <span>{n === 6 ? "×" : n === 9 ? "○" : ""}</span>
            </div>
          ))}
        </div>
        <span>{cast.resulting ? "变卦 · " + fullName(cast.resulting) : "六爻皆静"}</span>
      </div>
      <span>
        <BookOpen size={16} /> 查看六次投掷
      </span>
    </button>
  );
}

function Answer({
  visit: v,
  flight,
  origins,
  waiting,
  notice,
  stop,
  again,
  back,
  share,
  detail,
  sound,
  paused,
}: {
  sound: boolean;
  paused: boolean;
  visit: Visit;
  flight?: CardFlight;
  origins?: DOMRect[];
  waiting: boolean;
  notice: string;
  stop: () => void;
  again: () => void;
  back: () => void;
  share: () => void;
  detail: Inspect;
}) {
  const o = v.outcome,
    host = hosts[o.method],
    card = o.method === "tarot" ? atlasCards[o.index] : null;
  // Reopen each draw in its original mode, including older local visits
  // that still have a generated example in storage.
  const localCard = v.isDemo && o.method === "tarot" ? o : null;
  const localHeading = localCard?.reversed ? "逆位解读" : "正位解读";
  const lot = o.method === "lot" ? lotByNumber(o.number) : undefined;
  const readingTitle = host.name + (lot ? "解签" : card ? "解牌" : "解卦");
  const lines = v.isDemo ? [] : v.content.split(/\n\s*\n/).filter(Boolean);
  const date = v.date ?? (localCard && new Date(v.createdAt).toLocaleDateString("zh-CN"));
  const mode = v.isDemo
    ? localLabel(o.method)
    : v.modelName + (v.partial ? " · 部分内容" : "");
  return (
    <section className={s.answer} data-answer="" data-flipping={flight ? "" : undefined}
      data-landing={origins && o.method} aria-label="本次解读">
      <Sky outcome={o} paused={paused} />
      <Ripples outcome={o} sound={sound} paused={paused} />
      <div className={s.story}>
        <div className={s.storyArt}>
          <ResultObject outcome={o} detail={detail} flight={flight} origins={origins} />
        </div>
        <article>
          <div className={s.identity}>
            <div className={s.who}>
              {host.name} · {host.art}
              {card && (
                <span>
                  {card.numeral}　{card.english}
                  {card.sourceName !== card.name && `（${card.sourceName}）`}
                </span>
              )}
            </div>
            <h1>{titleOf(o)}</h1>
            {o.method !== "coins" && (
              <div className={s.keywords}>
                {o.method === "tarot" ? meaningKeywords(o, o.reversed) : "一支竹签，四句签诗"}
              </div>
            )}
          </div>
          <div className={s.query} data-question="">
            {date && <small>{date} · </small>}
            {v.question}
          </div>
          {localCard && (
            <section className={s.baseMeaning} aria-label={localHeading}>
              <h2>{localHeading}</h2>
              <CardMeaning card={localCard} reversed={localCard.reversed} />
            </section>
          )}
          {!v.isDemo && (
            <div className={s.body} data-ai-reading="">
              <h2>{readingTitle}<small>AI 解读</small></h2>
              {lines.map((line, i) => <p key={i}>{line}</p>)}
              {waiting && (
                <p role="status" className={s.typing}>
                  {host.name}正在{lines.length ? "落笔" : "解读"}…
                  {!lines.length && (o.method === "coins"
                    ? "　可先点开这次的卦象。"
                    : "　可以先展开下方的" + (lot ? "总说" : "基础牌义") + "。")}
                </p>
              )}
            </div>
          )}
          {notice && (
            <p role="status" className={s.warning}>
              {notice}
            </p>
          )}
          {o.method === "coins" && (
            <CoinReading lines={o.lines} question={v.question} />
          )}
          {lot && (
            <LotReading lot={lot} summary={v.isDemo ? v.content : lot.reading} expanded={v.isDemo || !!v.partial} />
          )}
          {o.method === "tarot" && !v.isDemo && (
            <details className={s.reference} aria-label="基础牌义" open={!!v.partial}>
              <summary>基础牌义<ChevronDown aria-hidden="true" /></summary>
              <CardMeaning card={o} reversed={o.reversed} />
            </details>
          )}
          {(!v.isDemo || o.method !== "coins") && <div className={s.mode}>{mode}</div>}
          <div className={s.mode}>本项目开源，核心玩法在浏览器中以纯前端方式运行。仅供娱乐，不以营利为目的，不作为现实决策依据。</div>
          <div className={s.actions}>
            {waiting ? (
              <button onClick={stop}>停笔</button>
            ) : (
              <>
                <button type="button" data-return="" onClick={back}>
                  回到阁中
                </button>
                <button onClick={again}>
                  <RotateCcw size={17} /> 再问{host.name}
                </button>
                {o.method === "tarot" && (
                  <button type="button" data-share="" onClick={share}>
                    <Share2 size={17} /> 分享此牌
                  </button>
                )}
              </>
            )}
          </div>
        </article>
      </div>
    </section>
  );
}

function RitualTitle({ method, question, from }: { method: Method; question: string; from?: Origin }) {
  const title = useRef<HTMLHeadingElement>(null);
  useLayoutEffect(() => {
    const el = title.current;
    if (!from || !el?.animate || matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const end = el.getBoundingClientRect();
    const x = from.x - end.left - end.width / 2;
    const y = from.y - end.top - end.height / 2;
    const scale = from.size / parseFloat(getComputedStyle(el).fontSize);
    const fly = el.animate([
      { transform: `translate(${x}px, ${y}px) scale(${scale})`, opacity: 0.88, textShadow: "0 1px 5px #120609" },
      { textShadow: "0 0 13px var(--accent), 0 2px 8px #120609", offset: 0.52 },
      { transform: "none", opacity: 1, textShadow: "0 0 0 transparent" },
    ], { duration: 540, easing: "cubic-bezier(.22,.66,.22,1)" });
    return () => fly.cancel();
  }, [from]);
  const host = hosts[method];
  return (
    <div className={s.ritualTitle}>
      <span>{host.name} · {host.art}</span>
      <h1 ref={title}>{question}</h1>
    </div>
  );
}

const names = {
  settings: "请神",
  history: "签匣",
  atlas: "图鉴",
  detail: "塔罗牌义",
  meaning: "解读详情",
  help: "入阁指南",
};

export function Pavilion() {
  const [phase, setPhase] = useState<Phase>("gate"),
    [method, setMethod] = useState<Method>("tarot");
  const [panel, setPanel] = useState<Section | null>(null);
  const [shareOpen, setShareOpen] = useState(false);
  const [passage, setPassage] = useState<number>();
  const [configs, setConfigs] = useState<ModelConfig[]>([DEFAULT_CONFIG]);
  const [configInfo, setConfigInfo] = useState("");
  const [configToast, setConfigToast] = useState<{ text: string } | null>(null);
  const [{ question, date, from, counter }, setEntry] = useState<{
    question: string; date: string; from?: Origin; counter?: PropOrigin;
  }>({
    question: "", date: "",
  });
  const [draft, setDraft] = useState(""),
    [chosenDay, setChosenDay] = useState("");
  const [greeting, setGreeting] = useState(0);
  const [visit, setVisit] = useState<Visit | null>(null);
  const [flight, setFlight] = useState<CardFlight>();
  const [origins, setOrigins] = useState<DOMRect[]>();
  const [notice, setNotice] = useState("");
  const [sound, setSound] = useState(false),
    [waiting, setWaiting] = useState(false);
  const abort = useRef<AbortController | null>(null);
  const locked = useRef(false);
  const [committed, setCommitted] = useState(false);
  const config = configs[0] ?? DEFAULT_CONFIG;

  useEffect(() => {
    removeOldReadings();
    setConfigs(loadModelConfigs());
    const silence = () => {
      if (document.hidden) quiet();
    };
    document.addEventListener("visibilitychange", silence);
    return () => {
      abort.current?.abort();
      abort.current = null;
      document.removeEventListener("visibilitychange", silence);
      releaseSound();
    };
  }, []);
  useEffect(() => {
    const escape = (e: KeyboardEvent) => {
      if (
        e.key !== "Escape" ||
        e.isComposing ||
        e.defaultPrevented ||
        e.repeat ||
        panel ||
        shareOpen ||
        waiting ||
        (phase === "ritual" && locked.current)
      )
        return;
      if (phase === "ask" || phase === "answer") go("hall");
      else if (phase === "ritual") go("ask");
      else if (phase === "hall") go("gate");
    };
    window.addEventListener("keydown", escape);
    return () => window.removeEventListener("keydown", escape);
  }, [phase, panel, shareOpen, waiting]);
  useEffect(() => {
    if (!configToast) return;
    const timer = window.setTimeout(() => setConfigToast(null), 4500);
    return () => window.clearTimeout(timer);
  }, [configToast]);
  function go(next: Phase) {
    quiet();
    locked.current = false;
    setCommitted(false);
    setFlight(undefined);
    setOrigins(undefined);
    setNotice("");
    setPhase(next);
    setPanel(null);
    setShareOpen(false);
  }
  function choose(cat: Method) {
    // Mount the table in the same render as the choice. Only the physics
    // engine and the texture files need warming for the selected cat.
    if (cat === "coins") void warmCoins();
    if (cat === "lot") warmBamboo();
    setMethod(cat);
    setChosenDay("");
    setGreeting(0);
    go("ask");
    if (sound) {
      foley("cloth", 0.62, cat === "lot" ? -0.65 : cat === "coins" ? 0 : 0.65);
      meow(cat);
    }
  }
  function apply(next: ModelConfig[], closeOnSave = false): string | null {
    const safe = next.length ? next : [{ ...DEFAULT_CONFIG }];
    if (!saveModelConfigs(safe)) {
      const error = "配置保存未完成，请检查浏览器存储权限或空间后重试。";
      // Keep the active configuration and the form's draft intact on failure.
      setConfigInfo(closeOnSave ? "" : error);
      return error;
    }
    setConfigs(safe);
    const message = "当前使用「" + safe[0].name + "」。" +
      (!safe[0].apiKey
        ? "未填 Key，塔罗按抽到的正位或逆位解读，摇签和六爻使用本地解读。"
        : safe[0].rememberKey
          ? "Key 已保存在此浏览器。"
          : "Key 仅在本次会话中使用。");
    setConfigInfo(message);
    if (closeOnSave) {
      setConfigToast({ text: message });
      setPanel(null);
    }
    return null;
  }
  function ask(text: string, day: string, origin?: Origin) {
    setEntry({ question: text, date: day, from: origin, counter: counterOrigin(method) });
    setVisit(null);
    go("ritual");
    if (sound) foley(method === "tarot" ? "shuffle" : "cloth", 0.61);
    // Load only the selected prop, during the ritual. Never wait on it to reveal.
    if (method === "lot") {
      const surface = new Image();
      surface.src = "/art/pavilion/slip.webp";
    }
    void import("./sky").catch(() => {});
  }
  function archive(item: Visit, message = "") {
    setVisit(item);
    setNotice([message, historyNotice(saveVisit(item))].filter(Boolean).join(" "));
  }
  // Start the reading as soon as the last physical decision is irreversible.
  // The remaining flip, lift or sixth toss stays visible while the stream begins.
  async function commit(outcome: Outcome, tosses?: string[]) {
    if (locked.current || phase !== "ritual") return;
    locked.current = true;
    setCommitted(true);
    // Tarot mounts Sky in this same update. A late warm-up would render
    // a second star field after the mounted canvas has already started.
    if (outcome.method !== "tarot") void import("./sky").then((m) => m.warmSky(outcome)).catch(() => {});
    const item: Visit = {
      id: crypto.randomUUID(),
      question,
      ...(date ? { date } : {}),
      createdAt: new Date().toISOString(),
      modelName: config.name,
      isDemo: false,
      outcome,
      ...(tosses && { tosses }),
      content: "",
    };
    setPanel(null);
    if (!config.apiKey.trim()) {
      archive(localVisit(item));
      return;
    }
    const controller = new AbortController();
    abort.current = controller;
    let partial = "";
    setVisit(item);
    setWaiting(true);
    try {
      const content = await streamVisit(item, config, controller.signal, (text) => {
        if (abort.current !== controller) return;
        partial = text;
        setVisit({ ...item, content: text });
      });
      if (abort.current === controller) archive({ ...item, content });
    } catch (err) {
      if (abort.current !== controller) return;
      const message = controller.signal.aborted
        ? "已停笔。"
        : err instanceof Error
          ? err.message
          : "模型暂时不可用。";
      if (partial.trim()) archive({ ...item, partial: true, content: partial }, message);
      else {
        const fallback = outcome.method === "tarot"
          ? " 未收到模型回答，已显示「" + titleOf(outcome) + "」的本地解读。"
          : " 没有收到模型内容，已用这次结果显示本地解读。";
        archive(localVisit(item), message + fallback);
      }
    } finally {
      if (abort.current === controller) {
        abort.current = null;
        setWaiting(false);
      }
    }
  }
  function reveal() {
    if (!locked.current) return;
    if (method !== "tarot" && !matchMedia("(prefers-reduced-motion: reduce)").matches) {
      const selector = method === "lot" ? "[data-drawn-slot]" : "[data-filled=true]";
      const rects = Array.from(document.querySelectorAll('[data-phase="show"] ' + selector), el => el.getBoundingClientRect());
      if (rects.length === (method === "lot" ? 1 : 6)) setOrigins(rects);
    }
    setPhase("answer");
    if (sound) foley(method === "lot" ? "stamp" : method === "coins" ? "resonance" : "reveal", 0.81);
  }
  function openVisit(v: Visit) {
    setMethod(v.outcome.method);
    setVisit(v);
    go("answer");
  }
  const canNavigate = phase !== "ritual" && !waiting;
  const destination = phase === "ritual" ? "ask" : phase === "hall" ? "gate" : "hall";
  return (
    <div className={s.game} data-pavilion="" data-screen={phase} data-host={method}>
      <Room
        phase={phase}
        method={method}
        paused={!!panel}
        choose={choose}
        enter={() => {
          if (phase === "gate") {
            go("hall");
            if (sound) foley("gate", 0.84);
          }
        }}
      />
      <header className={s.head}>
        {phase === "gate" ? (
          <button className={s.brand} onClick={() => setPanel("help")} aria-label={`${GAME_NAME} · ${names.help}`}>
            <svg
              viewBox="0 0 34 34"
              width={32}
              height={32}
              fill="none"
              stroke="currentColor"
              strokeWidth="1.45"
              strokeLinejoin="round"
              aria-hidden="true"
            >
              <path d="M4 8l8 4a19 19 0 0 1 10 0l8-4-1 12q-1 9-12 9T5 20Z" />
              <path d="M9 19q2 3 5 0m6 0q3 3 5 0M16 22h2M13 4q1 7 8 3a5 5 0 0 1-8-3" />
            </svg>
            <span>{GAME_NAME}</span>
          </button>
        ) : (
          <BackButton
            to={destination}
            data-cancel={phase === "ritual" ? "" : undefined}
            disabled={waiting || (phase === "ritual" && committed)}
            className={s.back}
            onClick={() => go(destination)}
          />
        )}
        <nav aria-label="阁内导航">
          {canNavigate && (
            <>
              <button aria-label="图鉴" title="图鉴" onClick={() => setPanel("atlas")}>
                <BookOpen />
                <span>图鉴</span>
              </button>
              <button aria-label="签匣" title="签匣" onClick={() => setPanel("history")}>
                <Archive />
                <span>签匣</span>
              </button>
              <button aria-label="请神" title="请神" onClick={() => setPanel("settings")}>
                <Settings2 />
                <span>请神</span>
              </button>
            </>
          )}
          <Music phase={phase} paused={!!panel} />
          <button
            aria-pressed={sound}
            title={sound ? "关闭音效" : "开启音效"}
            aria-label={sound ? "关闭音效" : "开启音效"}
            onClick={() => {
              if (sound) releaseSound();
              setSound(!sound && enableSound());
            }}
          >
            {sound ? <Volume2 /> : <VolumeX />}
            <span className={s.mobileLabel}>音效</span>
          </button>
        </nav>
      </header>
      <main className={s.main}>
        {phase === "gate" && <h1 className="visually-hidden">{GAME_NAME}</h1>}
        {phase === "ask" && (
          <Invitation
            method={method}
            sound={sound}
            greeting={greeting}
            changeGreeting={setGreeting}
            draft={draft}
            write={setDraft}
            chosenDay={chosenDay}
            setDay={setChosenDay}
            start={ask}
            reader={config.apiKey.trim() ? "交给 " + config.name + " 解读" : localLabel(method) + " · 未调用模型"}
            settings={() => setPanel("settings")}
          />
        )}
        {phase === "ritual" && (
          <>
            <RitualTitle method={method} question={question} from={from} />
            <div className={s.stage}>
              <TouchLight />
              {method === "tarot" ? (
                <TarotTable
                  counter={counter}
                  sound={sound}
                  onReveal={(card, origin) => {
                    setFlight(origin);
                    void commit({ method: "tarot", ...card });
                    reveal();
                  }}
                />
              ) : (
                <PhysicalRitual
                  counter={counter}
                  sound={sound}
                  method={method}
                  onLot={reveal}
                  onCoins={reveal}
                  onLotCommit={(number) => commit({ method: "lot", number })}
                  onCoinsCommit={(lines: CoinLine[], tosses: string[]) => commit({ method: "coins", lines }, tosses)}
                />
              )}
            </div>
          </>
        )}
        {phase === "answer" && visit && (
          <Answer
            key={visit.id}
            visit={visit}
            flight={flight}
            origins={origins}
            sound={sound}
            paused={!!panel}
            notice={notice}
            waiting={waiting}
            stop={() => abort.current?.abort()}
            again={() => choose(method)}
            back={() => {
              setDraft("");
              setChosenDay("");
              go("hall");
            }}
            share={() => setShareOpen(true)}
            detail={(part) => {
              if (visit.outcome.method === "tarot") setPanel("detail");
              if (visit.outcome.method === "coins") {
                setPassage(part);
                setPanel("meaning");
              }
            }}
          />
        )}
      </main>
      <div className={s.configToastRegion} role="status" aria-atomic="true" data-config-toast="">
        {configToast && (
          <div className={s.configToast}>
            <Check size={21} aria-hidden="true" />
            <div>
              <strong>保存成功</strong>
              <p>{configToast.text}</p>
            </div>
          </div>
        )}
      </div>
      {shareOpen && phase === "answer" && visit?.outcome.method === "tarot" && (
        <ShareModal visit={visit} onClose={() => setShareOpen(false)} />
      )}
      {panel && (
        <Modal label={names[panel]} close={() => setPanel(null)}>
          {panel === "settings" && (
            <SettingsPanel
              configs={configs}
              activeId={config.id}
              notice={configInfo}
              onSave={(m) => apply([m, ...configs.filter((c) => c.id !== m.id)].slice(0, 12), true)}
              onSelect={(id) => apply([...configs].sort((a, b) => Number(b.id === id) - Number(a.id === id)))}
              onRemove={(id) => apply(configs.filter((c) => c.id !== id))}
              onBack={() => setPanel(null)}
            />
          )}
          {panel === "meaning" && visit?.outcome.method === "coins" && (
            <InsightDialog lines={visit.outcome.lines} tosses={visit.tosses} initial={passage} />
          )}
          {panel === "history" && <ArchiveList open={openVisit} />}
          {(panel === "atlas" || panel === "detail") && (
            <Atlas
              initial={panel === "detail" && visit?.outcome.method === "tarot" ? visit.outcome : undefined}
            />
          )}
          {panel === "help" && (
            <div className={s.archive}>
              <h2>初访{GAME_NAME}</h2>
              <p>{hosts.lot.name}陪你摇签，{hosts.coins.name}等你掷六次铜钱，{hosts.tarot.name}请你亲手翻牌。三位猫仙的名字各取头一个字，就是「{GAME_NAME}」。</p>
              <p>点击发光门环推开木门，走到一位猫仙面前。拖动画面或按方向键、WASD 环顾，点猫咪或按 E 提问。每次只选一位，每一步也能点按完成。</p>
              <p>点猫仙给的问题，马上就能玩。也可以选「自由提问」自己写，或选「心中默念」，把问题留在心里。默认问今天，点日期可以换一天。</p>
              <p>摸摸猫的头，它会换两个问题。写到一半的字会保留，点「继续写」就能找回来。</p>
              <p>解读默认在本机生成。想让自己的模型回答，可在「请神」配置。签匣保存在当前浏览器。</p>
              <p>右上角的音符控制背景音乐，喇叭控制猫叫和器物音效。离开网页后声音暂停。</p>
              <p>场景和插画由 AI 生成，水波和光影由程序绘制。</p>
            </div>
          )}
        </Modal>
      )}
    </div>
  );
}
