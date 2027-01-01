"use client";

import { useEffect, useRef, useState } from "react";
import { Download, X } from "lucide-react";
import { buildTarotShareData, type TarotShareStyle } from "@/lib/game/share-tarot";
import type { Visit } from "@/lib/game/visit";
import { renderTarotShareBlob } from "./share-tarot-canvas";
import s from "./share-modal.module.css";

interface Props {
  visit: Visit;
  onClose: () => void;
}

export function ShareModal({ visit, onClose }: Props) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const [showQuestion, setShowQuestion] = useState(true);
  const [style, setStyle] = useState<TarotShareStyle>("elaborate");
  const [blob, setBlob] = useState<Blob | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [busy, setBusy] = useState(true);
  const [error, setError] = useState("");

  const meta = buildTarotShareData(visit, showQuestion);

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
    void renderTarotShareBlob(visit, { showQuestion, style })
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
  }, [visit, showQuestion, style]);

  useEffect(() => {
    return () => {
      if (previewUrl) URL.revokeObjectURL(previewUrl);
    };
  }, [previewUrl]);

  function handleSave() {
    if (!blob || !previewUrl || !meta) return;
    const link = document.createElement("a");
    link.href = previewUrl;
    link.download = meta.filename;
    document.body.appendChild(link);
    link.click();
    link.remove();
  }

  return (
    <dialog
      ref={dialogRef}
      className={s.dialog}
      aria-label="分享这张牌"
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
              alt={meta ? `${meta.card.name} · ${meta.orientation} 分享图预览` : "塔罗分享图预览"}
              className={s.previewImg}
              data-busy={busy}
            />
          )}
          {busy && <div className={s.status} role="status">正在绘制星月卡…</div>}
          {!busy && error && <p className={s.error} role="alert">{error}</p>}
        </div>

        <div className={s.controls}>
          <div className={s.heading}>
            <h2>分享这张牌</h2>
            <p>生成 3:4 高清图片（1080 × 1440），可直接保存或长按转发。</p>
          </div>

          <div className={s.divider} />

          <div className={s.settings}>
            <div className={s.toggleRow}>
              <div className={s.toggleText}>
                <strong id="share-style-label">卡片风格</strong>
                <span id="share-style-desc">
                  {style === "elaborate" ? "精美 · 慕夏细密画" : "简洁 · 星穹祭坛"}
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
