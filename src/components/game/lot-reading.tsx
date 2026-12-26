import { ChevronDown } from "lucide-react";
import { lotDetails, topics } from "@/lib/game/lot-details";
import type { Lot } from "@/lib/ritual/lots";
import s from "./lot-reading.module.css";

export function LotReading({ lot, summary, expanded }: { lot: Lot; summary: string; expanded: boolean }) {
  const { plain, story, related, answers } = lotDetails[lot.number];
  return (
    <section className={s.reading} aria-label="签文解读">
      <details open={expanded}>
        <summary>总说<ChevronDown aria-hidden="true" /></summary>
        <p>{summary}</p>
      </details>
      <details>
        <summary>逐句白话<ChevronDown aria-hidden="true" /></summary>
        <dl>
          {lot.poem.map((line, i) => (
            <div key={line}><dt>{line}</dt><dd>{plain[i]}</dd></div>
          ))}
        </dl>
      </details>
      <details>
        <summary>典故<span>{related && "借典 · "}{story[0]}</span><ChevronDown aria-hidden="true" /></summary>
        <p>{story[1]}</p>
      </details>
      <details>
        <summary>问事<ChevronDown aria-hidden="true" /></summary>
        <dl className={s.topics}>
          {topics.map((topic, i) => (
            <div key={topic}><dt>{topic}</dt><dd>{answers[i]}</dd></div>
          ))}
        </dl>
      </details>
    </section>
  );
}
