"use client";

import { useRef } from "react";
import type { DrawDetails } from "@/lib/ritual/draw";
import { fullName } from "@/lib/ritual/iching";
import { facesForToss } from "./ritual-objects";
import { LotTube, LotResult, RitualCoin, TarotArtwork } from "./art";
import { HexagramLines } from "./ritual-stage";
import styles from "./oracle.module.css";

export function ReadingArtifacts({ details }: { details: DrawDetails }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const faces = facesForToss(details.coins.lines[5]);
  return (
    <section className={styles.readingArtifacts} aria-label="这次作法的签、卦与塔罗">
      <figure className={styles.lotRecord}>
        <div className={styles.lotRecordArt}><LotTube className={styles.recordTube} /><LotResult number={details.lot.number} /></div>
        <figcaption>第 {details.lot.number} 签 · {details.lot.level}</figcaption>
      </figure>
      <figure className={styles.hexRecord}>
        <div className={styles.recordCoins} aria-hidden="true">{faces.map((face, index) => <span key={index}><RitualCoin face={face} /></span>)}</div>
        <HexagramLines lines={details.coins.lines} />
        <figcaption>{fullName(details.coins.primary)}{details.coins.resulting ? ` → ${fullName(details.coins.resulting)}` : ""}</figcaption>
      </figure>
      <figure className={styles.tarotRecord}>
        <button className={styles.cardOpen} type="button" onClick={() => dialog.current?.showModal()} aria-label={`放大${details.tarot.name}卡面`}>
          <TarotArtwork card={details.tarot} reversed={details.tarot.reversed} />
        </button>
        <figcaption>{details.tarot.name} · {details.tarot.reversed ? "逆位" : "正位"}<span>点击卡面放大</span></figcaption>
      </figure>
      <dialog className={styles.cardDialog} ref={dialog} onClick={(event) => { if (event.target === event.currentTarget) dialog.current?.close(); }} aria-label={`${details.tarot.name}完整卡面`}>
        <button className={styles.dialogClose} type="button" onClick={() => dialog.current?.close()} autoFocus>关闭卡面</button>
        <TarotArtwork card={details.tarot} reversed={details.tarot.reversed} />
        <p>{details.tarot.name} · {details.tarot.reversed ? "逆位" : "正位"}</p>
      </dialog>
    </section>
  );
}
