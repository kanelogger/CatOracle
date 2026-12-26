"use client";

import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { ArrowLeft, ChevronLeft, ChevronRight, Search } from "lucide-react";
import { atlasCards, meaningKeywords } from "@/lib/game/tarot-meanings";
import { HOST_NAMES } from "@/lib/game/identity";
import { TAROT, type TarotCard } from "@/lib/ritual/tarot";
import { TarotArtwork } from "../art";
import { CardMeaning } from "./card-meaning";
import styles from "./atlas.module.css";

type Selection = { index: number; reversed: boolean };
const suits = ["权杖", "圣杯", "宝剑", "星币"];

// Delay decoding the 22 full-size paintings until they approach the visible rows.
function Thumbnail({ card }: { card: TarotCard }) {
  const ref = useRef<HTMLDivElement>(null);
  const [visible, setVisible] = useState(false);
  useEffect(() => {
    if (typeof IntersectionObserver === "undefined") {
      setVisible(true);
      return;
    }
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (!entry.isIntersecting) return;
        setVisible(true);
        observer.disconnect();
      },
      { root: ref.current?.closest("dialog"), rootMargin: "150px" },
    );
    observer.observe(ref.current!);
    return () => observer.disconnect();
  }, []);
  return (
    <div ref={ref} className={styles.thumbnail}>
      {visible && <TarotArtwork card={card} />}
    </div>
  );
}

function Portrait({ card, reversed }: { card: TarotCard; reversed: boolean }) {
  return (
    <figure className={styles.portrait}>
      <svg className={styles.dial} viewBox="0 0 600 600" fill="none" stroke="currentColor" aria-hidden="true">
        <circle cx="300" cy="300" r="268" strokeDasharray="1 10.69" strokeWidth="20" />
        <circle cx="300" cy="300" r="248" />
        <circle cx="300" cy="300" r="208" />
        <path d="M0 300H600M300 0V600M72 72L528 528M72 528L528 72" />
        <path
          fill="currentColor"
          d="M52 248Q55 297 89 300Q55 303 52 352Q49 303 15 300Q49 297 52 248M548 248Q551 297 585 300Q551 303 548 352Q545 303 511 300Q545 297 548 248"
        />
      </svg>
      <div className={styles.painting}>
        <TarotArtwork eager card={card} reversed={reversed} />
      </div>
    </figure>
  );
}

export function Atlas({ initial }: { initial?: Selection }) {
  const [selected, select] = useState<Selection | undefined>(initial);
  const [minor, setMinor] = useState(false);
  const [query, setQuery] = useState("");
  const container = useRef<HTMLDivElement>(null);
  const last = useRef<number | undefined>(undefined);
  const term = query.trim().toLowerCase();
  const matches = atlasCards.filter((card) => {
    if (!term) return minor === (card.index >= TAROT.length);
    if (/^\d+$/.test(term)) return card.index === Number(term);
    if (/^[ivx]+$/.test(term)) return card.numeral.toLowerCase() === term;
    return [card.name, card.sourceName, card.english, meaningKeywords(card, false), meaningKeywords(card, true)].some((value) =>
      value.toLowerCase().includes(term),
    );
  });
  const card = selected && atlasCards[selected.index];
  useLayoutEffect(() => {
    const el = container.current;
    if (!el) return;
    if (card) {
      el.closest("dialog")?.scrollTo({ top: 0 });
      if (last.current === undefined) el.querySelector("h2")?.focus({ preventScroll: true });
    } else if (last.current !== undefined) {
      el.querySelector<HTMLButtonElement>('[data-thumb="' + last.current + '"]')?.focus();
    }
    last.current = card?.index;
  }, [card]);

  if (!card || !selected) {
    const majors = matches.filter(item => item.index < TAROT.length);
    const minors = matches.filter(item => item.index >= TAROT.length);
    const entry = (item: typeof atlasCards[number]) => (
      <li key={item.index}>
        <button
          type="button"
          data-thumb={item.index}
          onClick={() => select({ index: item.index, reversed: false })}
          aria-label={`查看${item.name}牌义`}
        >
          {TAROT[item.index] && <Thumbnail card={TAROT[item.index]} />}
          <span className={styles.name}>
            {item.numeral && <span>{item.numeral}</span>}
            {item.name}
          </span>
          <span className={styles.english}>{item.english}</span>
        </button>
      </li>
    );
    return (
      <div className={styles.atlas} ref={container}>
        <div className={styles.header}>
          <h2>{HOST_NAMES.tarot}的塔罗图鉴</h2>
          <label className={styles.search}>
            <Search size={18} />
            <input
              type="search"
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              aria-label="搜索塔罗牌"
              placeholder="搜索牌名、编号或关键词"
            />
          </label>
        </div>
        {term ? (
          <p className={styles.count} role="status">
            {matches.length ? `找到 ${matches.length} 张牌` : "没有找到，换个词试试。"}
          </p>
        ) : (
          <div className={styles.categories} role="group" aria-label="牌组">
            <button type="button" aria-pressed={!minor} onClick={() => setMinor(false)}>大牌 · {TAROT.length}</button>
            <button type="button" aria-pressed={minor} onClick={() => setMinor(true)}>小牌 · {atlasCards.length - TAROT.length}</button>
          </div>
        )}
        {majors.length > 0 && <ul className={styles.grid} aria-label="大阿卡纳">{majors.map(entry)}</ul>}
        {minors.length > 0 && (
          <div className={styles.suits}>
            {suits.map(suit => {
              const group = minors.filter(item => item.name.startsWith(suit));
              return group.length > 0 && (
                <section key={suit}>
                  <h3>{suit}</h3>
                  <ul>{group.map(entry)}</ul>
                </section>
              );
            })}
          </div>
        )}
      </div>
    );
  }

  const painting = TAROT[card.index];
  const { reversed } = selected;
  const changeSide = (side: boolean) => select({ index: card.index, reversed: side });
  const position = matches.indexOf(card);
  const advance = (step: number) => {
    const next = matches[(position + step + matches.length) % matches.length];
    select({ index: next.index, reversed });
  };
  return (
    <div className={styles.atlas} data-atlas-detail={initial ? "result" : "browse"} ref={container}>
      {!initial && (
        <nav className={styles.nav} aria-label="切换塔罗牌">
          <button type="button" onClick={() => select(undefined)}>
            <ArrowLeft size={18} />
            {term ? "搜索结果" : "全部牌面"}
          </button>
          {matches.length > 1 && (
            <div className={styles.pages}>
              <button type="button" onClick={() => advance(-1)} aria-label="上一张">
                <ChevronLeft size={21} />
              </button>
              <span>
                {position + 1} / {matches.length}
              </span>
              <button type="button" onClick={() => advance(1)} aria-label="下一张">
                <ChevronRight size={21} />
              </button>
            </div>
          )}
        </nav>
      )}
      <article className={painting ? styles.detail : styles.textOnly}>
        {painting && <Portrait key={card.index} card={painting} reversed={initial?.reversed ?? false} />}
        <div className={styles.reading}>
          <div className={styles.title}>
            <h2 tabIndex={-1} aria-live="polite">
              <span>
                {card.numeral || "小阿卡纳"} · {card.english}
              </span>
              {card.name}
              {card.sourceName !== card.name && <small>（{card.sourceName}）</small>}
            </h2>
            <div role="group" aria-label="选择正逆位牌义" className={styles.sides}>
              <button type="button" aria-pressed={!reversed} onClick={() => changeSide(false)}>
                正位
              </button>
              <button type="button" aria-pressed={reversed} onClick={() => changeSide(true)}>
                逆位
              </button>
            </div>
          </div>
          <div aria-live="polite" aria-atomic="true">
            <p className={styles.keywords}>
              {reversed ? "逆位" : "正位"}　
              {meaningKeywords(card, reversed)}
            </p>
            <div className={styles.rule} aria-hidden="true">
              ✦
            </div>
            <CardMeaning card={card} reversed={reversed} />
          </div>
        </div>
      </article>
    </div>
  );
}
