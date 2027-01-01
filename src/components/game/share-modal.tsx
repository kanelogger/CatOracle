"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { Download, X } from "lucide-react";
import { buildCoinsShareData } from "@/lib/game/share-coins";
import { buildLotShareData } from "@/lib/game/share-lot";
import { buildTarotShareData, type TarotShareStyle } from "@/lib/game/share-tarot";
import type { Visit } from "@/lib/game/visit";
import { renderCoinsShareBlob } from "./share-coins-canvas";
import { renderLotShareBlob } from "./share-lot-canvas";
import { renderTarotShareBlob } from "./share-tarot-canvas";
import s from "./share-modal.module.css";

interface Props {
  visit: Visit;
  onClose: () => void;
}

type ShareStyle = TarotShareStyle;

export function ShareModal({ visit, onClose }: Props) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const [showQuestion, setShowQuestion] = useState(true);
  const [style, setStyle] = useState<ShareStyle>("elaborate");
  const [blob, setBlob] = useState<Blob | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [busy, setBusy] = useState(true);
  const [error, setError] = useState("");

  const method = visit.outcome.method;

  const view = useMemo(() => {
    if (method === "lot") {
      const data = buildLotShareData(visit, showQuestion);
      return {
        title: "分享这支签",
        busyText: "正在绘制冷金笺…",
        elaborateDesc: "精美 · 宋画冷金笺",
        simpleDesc: "简洁 · 水乡灯影笺",
        alt: data
          ? `${data.inscription}${data.gradeLabel ? ` · ${data.gradeLabel}` : ""} 分享图预览`
          : "摇签分享图预览",
        filename: data?.filename ?? "",
      };
    }
    if (method === "coins") {
      const data = buildCoinsShareData(visit, showQuestion);
      return {
        title: "分享这卦",
        busyText: "正在绘制错金卦牌…",
        elaborateDesc: "精美 · 汉风错金银",
        simpleDesc: "简洁 · 玄青玉盘笺",
        alt: data ? `${data.hexPairTitle} 分享图预览` : "六爻分享图预览",
        filename: data?.filename ?? "",
      };
    }
    const data = buildTarotShareData(visit, showQuestion);
    return {
      title: "分享这张牌",
      busyText: "正在绘制星月卡…",
      elaborateDesc: "精美 · 慕夏细密画",
      simpleDesc: "简洁 · 星穹祭坛",
      alt: data ? `${data.card.name} · ${data.orientation} 分享图预览` : "塔罗分享图预览",
      filename: data?.filename ?? "",
    };
  }, [method, visit, showQuestion]);

  useEffect(() => {
    const el = dialogRef.current;
    if (!el) return;
    el.showModal();
    return () => {
      if (el.open) el.close();
    };
  }, []);

  useEffect(() => {
    let live = true;
    setBusy(true);
    setError("");
    const renderPromise =
      method === "lot"
        ? renderLotShareBlob(visit, { showQuestion, style })
        : method === "coins"
          ? renderCoinsShareBlob(visit, { showQuestion, style })
          : renderTarotShareBlob(visit, { showQuestion, style });

    void renderPromise
      .then((nextBlob) => {
        const nextUrl = URL.createObjectURL(nextBlob);
        if (!live) {
          URL.revokeObjectURL(nextUrl);
          return;
        }
        setBlob(nextBlob);
        setPreviewUrl(nextUrl);
      })
      .catch((err) => {
        if (!live) return;
        setError(err instanceof Error ? err.message : "生成分享图片失败，请稍后重试。");
      })
      .finally(() => {
        if (live) setBusy(false);
      });

    return () => {
      live = false;
    };
  }, [method, visit, showQuestion, style]);

  useEffect(() => {
    return () => {
      if (previewUrl) URL.revokeObjectURL(previewUrl);
    };
  }, [previewUrl]);

  function handleSave() {
    if (!blob || !previewUrl || !view.filename) return;
    const link = document.createElement("a");
    link.href = previewUrl;
    link.download = view.filename;
    document.body.appendChild(link);
    link.click();
    link.remove();
  }

  return (
    <dialog
      ref={dialogRef}
      className={s.dialog}
      aria-label={view.title}
      onCancel={(e) => {
        e.preventDefault();
        onClose();
      }}
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className={s.panel}>
        <button type="button" className={s.close} aria-label="关闭" onClick={onClose}>
          <X size={22} />
        </button>

        <div className={s.previewWrap}>
          {previewUrl && (
            <img
              src={previewUrl}
              alt={view.alt}
              className={s.previewImg}
              data-busy={busy}
            />
          )}
          {busy && <div className={s.status} role="status">{view.busyText}</div>}
          {!busy && error && <p className={s.error} role="alert">{error}</p>}
        </div>

        <div className={s.controls}>
          <div className={s.heading}>
            <h2>{view.title}</h2>
            <p>生成 3:4 高清图片（1080 × 1440），可直接保存或长按转发。</p>
          </div>

          <div className={s.divider} />

          <div className={s.settings}>
            <div className={s.toggleRow}>
              <div className={s.toggleText}>
                <strong id="share-style-label">卡片风格</strong>
                <span id="share-style-desc">
                  {style === "elaborate" ? view.elaborateDesc : view.simpleDesc}
                </span>
              </div>
              <div className={s.styleControl}>
                <span
                  className={s.styleOption}
                  data-active={style === "simple"}
                  onClick={() => setStyle("simple")}
                >
                  简洁
                </span>
                <button
                  type="button"
                  role="switch"
                  aria-checked={style === "elaborate"}
                  aria-labelledby="share-style-label"
                  aria-describedby="share-style-desc"
                  className={`${s.switch} ${s.styleSwitch}`}
                  onClick={() =>
                    setStyle((prev) => (prev === "elaborate" ? "simple" : "elaborate"))
                  }
                >
                  <span className={s.thumb} />
                </button>
                <span
                  className={s.styleOption}
                  data-active={style === "elaborate"}
                  onClick={() => setStyle("elaborate")}
                >
                  精美
                </span>
              </div>
            </div>

            <div className={s.rowDivider} />

            <div className={s.toggleRow}>
              <div className={s.toggleText}>
                <strong id="share-question-label">显示我的提问</strong>
                <span>关闭后隐去顶部日期与问题</span>
              </div>
              <button
                type="button"
                role="switch"
                aria-checked={showQuestion}
                aria-labelledby="share-question-label"
                className={s.switch}
                onClick={() => setShowQuestion((prev) => !prev)}
              >
                <span className={s.thumb} />
              </button>
            </div>
          </div>

          <div className={s.actions}>
            <button
              type="button"
              className={s.saveButton}
              disabled={busy || !previewUrl || !!error}
              onClick={handleSave}
            >
              <Download size={18} aria-hidden="true" />
              保存图片
            </button>
            <p className={s.tip}>移动端亦可直接长按左侧图片保存</p>
          </div>
        </div>
      </div>
    </dialog>
  );
}
