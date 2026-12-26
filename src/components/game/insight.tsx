"use client";

import { useState } from "react";
import { lineText } from "@/lib/game/coin-reading";
import { changes } from "@/lib/game/changes";
import { HOST_NAMES } from "@/lib/game/identity";
import { LINE_NAMES, TRIGRAMS, fullName, readCoins, type CoinLine } from "@/lib/ritual/iching";
import s from "./insight.module.css";

const lineNames = { 6: "老阴", 7: "少阳", 8: "少阴", 9: "老阳" };

type CastProps = { lines: CoinLine[]; tosses?: string[]; initial?: number };

function Cast({ lines, tosses, initial }: CastProps) {
  const { primary, resulting, changing } = readCoins(lines);
  const [index, setIndex] = useState(initial ?? (changing[0] ?? 1) - 1);
  const selected = lines[index];
  const verse = lineText(primary, index);
  const heads = selected - 6;
  const faces = tosses?.[index] ?? "字".repeat(heads) + "背".repeat(3 - heads);
  const half = index < 3 ? "下" : "上";
  const trigram = index < 3 ? primary.lower : primary.upper;
  const moving = changing.includes(index + 1);
  const yang = selected % 2 === 1;
  return (
    <article className={s.layout} data-insight="coins">
      <div className={s.chart}>
        <div className={s.columns} aria-hidden="true">
          <span>爻位</span>
          <span>本卦</span>
          <span />
          <span>{resulting ? "变卦" : "不变"}</span>
          <span>点数</span>
        </div>
        <div className={s.lines} role="group" aria-label="从下往上，查看六次投掷">
          {lines.map((line, i) => {
            const change = line === 6 || line === 9;
            const solid = line % 2 === 1;
            return (
              <button
                key={i}
                type="button"
                className={s.columns}
                aria-pressed={index === i}
                data-toss={i + 1}
                data-change={change}
                onClick={() => setIndex(i)}
                aria-label={`第 ${i + 1} 掷，${LINE_NAMES[i]}爻，${line} 点，${lineNames[line]}，${change ? "变" : "不变"}`}
              >
                <span>{LINE_NAMES[i]}爻</span>
                <i data-solid={solid} />
                <span className={s.arrow}>{change ? "→" : "·"}</span>
                <i data-solid={change ? !solid : solid} />
                <span>{line}</span>
              </button>
            );
          })}
        </div>
        <span className={s.hint}>从下往上，点任一爻看铜钱</span>
      </div>
      <div className={s.reading}>
        <div className={s.kicker}>{HOST_NAMES.coins}　／　六次投掷</div>
        <h2>
          {fullName(primary)}
          {resulting && (
            <>
              {" "}
              <span>→</span> {fullName(resulting)}
            </>
          )}
        </h2>
        <p>本卦取自六次掷钱，前三次组成下卦，后三次组成上卦。</p>
        <div className={s.rule} aria-hidden="true">
          ✦
        </div>
        <div aria-live="polite" aria-atomic="true">
          <div key={index} className={s.passage}>
            <h3>
              第 {index + 1} 掷 · {verse.name} · {lineNames[selected]}
            </h3>
            <p>{verse.original}</p>
            <p>{verse.plain}</p>
            <div className={s.receipt}>
              <span className={s.coins} aria-hidden="true">
                {Array.from(faces, (face, i) => (
                  <img
                    key={i}
                    width={56}
                    height={56}
                    alt=""
                    src={face === "字" ? "/art/pavilion/coin-head.webp" : "/art/pavilion/coin-tail.webp"}
                  />
                ))}
              </span>
              <div>
                <strong>
                  {tosses ? faces.split("").join(" · ") : `${heads} 字 ${3 - heads} 背`}
                </strong>
                <span>
                  {Array.from(faces, face => face === "字" ? 3 : 2).join(" + ")} = {selected}
                </span>
              </div>
            </div>
            <p>
              字面算 3 点，背面算 2 点，顺序不影响总数。这次得到{yang ? "一条实线（阳）" : "一条断线（阴）"}，是
              {half}卦「{trigram}」的一部分。「{trigram}」代表{TRIGRAMS[trigram].image}。
              {moving ? `三枚同面，这一爻要变，${yang ? "阳变阴" : "阴变阳"}。` : "字、背都有，这一爻保持原样。"}
            </p>
          </div>
        </div>
        <div className={s.note}>
          <h4>
            {resulting ? `${changing.length} 个动爻，变出「${fullName(resulting)}」` : "六爻都静，没有变卦"}
          </h4>
          <p>
            {resulting
              ? `翻转${changing.map(n => lineText(primary, n - 1).name).join("、")}，之卦的卦辞是「${changes[resulting.number - 1][0]}」`
              : `这六次都没有三枚同面，六条线都不翻转。本卦的卦辞是「${changes[primary.number - 1][0]}」`}
          </p>
        </div>
      </div>
    </article>
  );
}

export function InsightDialog(props: CastProps) {
  return (
    <div className={s.insight}>
      <Cast {...props} />
    </div>
  );
}
