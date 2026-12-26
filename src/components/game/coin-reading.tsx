"use client";

import { useEffect, useRef, useState } from "react";
import { BookOpen, ChevronRight, X } from "lucide-react";
import { changes } from "@/lib/game/changes";
import { fullName, type CoinLine, type Hexagram } from "@/lib/ritual/iching";
import { notes } from "@/lib/game/coin-notes";
import { bits, coinReading, lineName, specialText } from "@/lib/game/coin-reading";
import s from "./coin-reading.module.css";

function Figure({ hex, moving = [] }: { hex: Hexagram; moving?: number[] }) {
  return (
    <span className={s.figure} aria-hidden="true">
      {bits(hex).map((yang, i) => <i key={i} data-yang={yang} data-moving={moving.includes(i + 1)} />)}
    </span>
  );
}

function Reference({ hex, moving, close }: { hex: Hexagram; moving: number[]; close: () => void }) {
  const ref = useRef<HTMLDialogElement>(null);
  const text = notes[hex.number];
  const extra = specialText(hex);
  const [judgment, , verses] = changes[hex.number - 1];
  const [plain, setPlain] = useState(true);
  useEffect(() => {
    const dialog = ref.current!;
    dialog.showModal();
    return () => dialog.close();
  }, []);
  return (
    <dialog className={s.sheet} ref={ref} aria-labelledby="reading-title"
      onKeyDown={event => { if (event.key === "Escape") event.stopPropagation(); }}
      onCancel={event => { event.preventDefault(); close(); }}
      onClick={event => { if (event.target === event.currentTarget) close(); }}>
      <header>
        <Figure hex={hex} moving={moving} />
        <div><small>第 {hex.number} 卦 · {hex.lower}下{hex.upper}上</small><h2 id="reading-title">{fullName(hex)}</h2></div>
        <button className={s.close} aria-label="关闭卦解" onClick={close}><X /></button>
      </header>
      <div className={s.paper}>
        <div className={s.heading}>
          <h3>卦辞与爻辞</h3>
          <button onClick={() => setPlain(!plain)}>{plain ? "只看原文" : "显示白话"}</button>
        </div>
        {[-1, 5, 4, 3, 2, 1, 0].map(i => (
          <div className={s.row} key={i} data-moving={moving.includes(i + 1)}>
            <b>{i < 0 ? "卦辞" : lineName(hex, i)}{moving.includes(i + 1) && <small>动</small>}</b>
            <div>{i < 0 ? judgment : verses[i]}{plain && <p>{i < 0 ? text.gloss : text.lines[i]}</p>}</div>
          </div>
        ))}
        {extra && (
          <div className={s.row} data-moving={moving.length === 6}>
            <b>{extra.name}</b>
            <div>{extra.original}{plain && <p>{extra.plain}</p>}</div>
          </div>
        )}
        <h3>大象</h3>
        <div>{text.image[0]}{plain && <p>{text.image[1]}</p>}</div>
        {plain && <>
          <h3>问事</h3>
          {["感情", "工作", "财运"].map((topic, i) =>
            <div className={s.row} key={topic}><b>{topic}</b><div>{text.topics[i]}</div></div>)}
        </>}
      </div>
    </dialog>
  );
}

export function CoinReading({ lines, question }: {
  lines: CoinLine[];
  question: string;
}) {
  const { primary, resulting, changing, moving, extra, start, turn, end, many, context } = coinReading(lines, question);
  const [index, select] = useState(resulting ? 1 : 0);
  const [detail, show] = useState<Hexagram>();
  const hex = index === 2 && resulting ? resulting : primary;
  const tabs = resulting ? ["本卦", "变爻", "之卦"] : ["本卦"];
  const focus = index === 0 ? start : index === 2 ? end : turn;
  return (
    <div className={s.reading} data-coin-reading="">
      <nav className={s.tabs} aria-label="解卦角度">
        {tabs.map((label, i) => (
          <button key={label} aria-pressed={index === i} onClick={() => select(i)} aria-controls="coin-panel">
            {i !== 1 && <Figure hex={i === 2 && resulting ? resulting : primary} />}
            {label}{i === 1 && <span>（{changing.length}）</span>}
          </button>
        ))}
        {!resulting && <span className={s.still}>六爻皆静</span>}
      </nav>
      <div id="coin-panel" key={index} className={s.pane} aria-live="polite" aria-label={tabs[index]}>
        {index === 1 ? (
          <>
            <p className={s.take}>{focus}{context && " " + context}</p>
            {extra && (
              <div className={s.verse}>
                <strong>{extra.name}</strong>
                <div>{extra.original}<p>{extra.plain}</p></div>
              </div>
            )}
            {moving.map(row => (
              <div key={row.name} className={s.verse} data-moving-line={row.name}>
                <strong>{row.name}</strong>
                <div>{row.original}<p>{row.plain}{many && " " + row.cue}</p></div>
              </div>
            ))}
          </>
        ) : (
          <>
            <p className={s.take}>{focus}</p>
            <p className={s.caption}>第 {hex.number} 卦 · {fullName(hex)}</p>
            <div className={s.verse}>
              <strong>卦辞</strong>
              <div>{changes[hex.number - 1][0]}<p>{notes[hex.number].gloss}</p></div>
            </div>
          </>
        )}
      </div>
      <div className={s.links}>
        {(resulting ? [primary, resulting] : [primary]).map(h => (
          <button key={h.name} onClick={() => show(h)} aria-haspopup="dialog">
            <BookOpen size={16} />{h.name}卦详解<ChevronRight size={14} />
          </button>
        ))}
      </div>
      {detail && <Reference hex={detail} moving={detail.number === primary.number ? changing : []} close={() => show(undefined)} />}
    </div>
  );
}
