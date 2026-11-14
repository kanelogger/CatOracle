"use client";

import { useEffect, useId, useRef, useState, type FormEvent } from "react";
import { ArrowLeft, Check, ExternalLink, Eye, EyeOff, ListRestart, LoaderCircle, Plus, Trash2 } from "lucide-react";
import { DEFAULT_CONFIG, testConnection } from "@/lib/client";
import { CUSTOM_PROVIDER_ID, PROVIDER_PRESETS, presetById } from "@/lib/providers";
import type { ModelConfig } from "@/lib/types";
import styles from "./utility-views.module.css";

interface SettingsPanelProps {
  configs: ModelConfig[];
  activeId: string;
  onSelect: (id: string) => void;
  onSave: (config: ModelConfig) => void;
  onRemove: (id: string) => void;
  onBack: () => void;
  busy?: boolean;
  notice?: string;
}

type FieldName = "name" | "baseUrl" | "model" | "apiKey";
type Feedback = { kind: "success" | "error"; text: string } | null;

function configForPreset(id: string, base: ModelConfig): ModelConfig {
  const preset = presetById(id);
  return preset
    ? { ...base, provider: preset.id, baseUrl: preset.baseUrl, model: preset.suggestedModels[0] ?? "", name: base.name || preset.name }
    : { ...base, provider: CUSTOM_PROVIDER_ID, baseUrl: "", model: "" };
}

export function SettingsPanel({ configs, activeId, onSelect, onSave, onRemove, onBack, busy = false, notice = "" }: SettingsPanelProps) {
  const active = configs.find((config) => config.id === activeId) ?? configs[0] ?? DEFAULT_CONFIG;
  const [draft, setDraft] = useState<ModelConfig>({ ...active });
  const [visible, setVisible] = useState(false);
  const [loading, setLoading] = useState(false);
  const [models, setModels] = useState<string[]>([]);
  const [feedback, setFeedback] = useState<Feedback>(null);
  const [errors, setErrors] = useState<Partial<Record<FieldName, string>>>({});
  const [removeConfirm, setRemoveConfirm] = useState(false);
  const controller = useRef<AbortController | null>(null);
  const form = useRef<HTMLFormElement>(null);
  const id = useId();
  const isSaved = configs.some((config) => config.id === draft.id);
  const preset = presetById(draft.provider);

  function reset() {
    controller.current?.abort();
    controller.current = null;
    setLoading(false);
    setFeedback(null);
    setErrors({});
    setRemoveConfirm(false);
  }

  useEffect(() => {
    reset();
    setDraft({ ...active });
    setModels([]);
    setVisible(false);
  }, [active]);

  useEffect(() => () => controller.current?.abort(), []);

  function update<K extends keyof ModelConfig>(key: K, value: ModelConfig[K]) {
    reset();
    setDraft((current) => ({ ...current, [key]: value }));
  }

  function choosePreset(providerId: string) {
    if (busy) return;
    reset();
    setModels([]);
    setDraft((current) => configForPreset(providerId, {
      ...current,
      apiKey: "",
      rememberKey: false,
      name: current.name === presetById(current.provider)?.name ? "" : current.name,
    }));
  }

  function addConfig() {
    if (busy) return;
    reset();
    setModels([]);
    setDraft(configForPreset("deepseek", { id: crypto.randomUUID(), name: "", provider: "deepseek", baseUrl: "", model: "", apiKey: "" }));
    setVisible(false);
  }

  function validate(forListing: boolean): boolean {
    const next: Partial<Record<FieldName, string>> = {};
    if (!forListing && !draft.name.trim()) next.name = "给这份配置起个名字。";
    try {
      const url = new URL(draft.baseUrl.trim());
      if (url.protocol !== "https:" || (url.port && url.port !== "443") || url.username || url.password || url.search || url.hash) {
        next.baseUrl = "请使用默认端口、不含账号、查询参数和片段的 HTTPS 地址。";
      }
    } catch {
      next.baseUrl = "请填写完整的 HTTPS 服务地址。";
    }
    if (!forListing && !draft.model.trim()) next.model = "选一个模型，或手动填写模型名称。";
    if (forListing && !draft.apiKey.trim()) next.apiKey = "先粘贴 API Key，才能获取模型列表。";
    setErrors(next);
    const first = (Object.keys(next) as FieldName[])[0];
    if (first) {
      form.current?.querySelector<HTMLInputElement>(`[name="${first}"]`)?.focus();
      return false;
    }
    return true;
  }

  function save(event: FormEvent) {
    event.preventDefault();
    if (busy || loading || !validate(false)) return;
    onSave({
      ...draft,
      name: draft.name.trim(),
      baseUrl: draft.baseUrl.trim().replace(/\/+$/, ""),
      model: draft.model.trim(),
      apiKey: draft.apiKey.trim(),
      rememberKey: !!draft.rememberKey,
    });
  }

  async function listModels() {
    if (loading || busy || !validate(true)) return;
    const request = new AbortController();
    controller.current = request;
    setLoading(true);
    try {
      const result = await testConnection({ ...draft }, request.signal);
      if (controller.current !== request) return;
      setModels(result.models ?? []);
      setFeedback({ kind: "success", text: result.message });
    } catch (error) {
      if (controller.current !== request || request.signal.aborted) return;
      setFeedback({ kind: "error", text: error instanceof Error ? error.message : "连接失败，请检查配置后重试。" });
    } finally {
      if (controller.current === request) {
        controller.current = null;
        setLoading(false);
      }
    }
  }

  const suggestions = [...new Set([...(preset?.suggestedModels ?? []), ...models])];

  return (
    <section className={styles.page} aria-labelledby={`${id}-title`}>
      <button className="back-link" onClick={onBack} type="button"><ArrowLeft size={16} aria-hidden="true" /> 回去问卦</button>
      <header className={styles.pageHeader}>
        <h1 id={`${id}-title`} className={styles.title} tabIndex={-1}>请神：模型设置</h1>
        <p className={styles.intro}>选一家模型服务，粘贴你自己的 API Key，再挑一个模型。所有服务商都用同一套 OpenAI 兼容接口，按各家的用量计费。</p>
      </header>

      {busy && <p className={styles.busyNote} role="status">签文书写中，结束后可以修改设置。</p>}
      {notice && <p className={styles.busyNote} role="status">{notice}</p>}

      <div className={styles.settingsLayout}>
        <aside className={styles.configSidebar} aria-label="已保存的配置">
          <div className={styles.sidebarHeading}><h2>我的神仙</h2><span>{configs.length} 份</span></div>
          <div className={styles.configList}>
            {configs.map((config) => (
              <button
                key={config.id}
                type="button"
                className={styles.configItem}
                data-selected={draft.id === config.id}
                aria-pressed={draft.id === config.id}
                onClick={() => {
                  if (busy) return;
                  if (config.id === activeId) { reset(); setDraft({ ...config }); setModels([]); }
                  else onSelect(config.id);
                }}
                disabled={busy}
              >
                <span><strong>{config.name}</strong><small>{presetById(config.provider)?.name ?? "自定义"} · {config.model}</small></span>
                {config.id === activeId && <Check size={16} aria-label="当前使用" />}
              </button>
            ))}
            {!isSaved && <p className={styles.unsaved}>新配置（未保存）</p>}
          </div>
          <button type="button" className="text-button" onClick={addConfig} disabled={busy || configs.length >= 12}><Plus size={16} aria-hidden="true" /> 新建配置</button>
        </aside>

        <form ref={form} className={styles.settingsForm} onSubmit={save} noValidate>
          <fieldset className={styles.providerGrid} disabled={busy}>
            <legend>模型服务</legend>
            {[...PROVIDER_PRESETS, { id: CUSTOM_PROVIDER_ID, name: "自定义", note: "部署者允许的其他 OpenAI 兼容服务" }].map((item) => (
              <label key={item.id} className={styles.providerCard} data-selected={draft.provider === item.id}>
                <input type="radio" name="provider" value={item.id} checked={draft.provider === item.id} onChange={() => choosePreset(item.id)} />
                <strong>{item.name}</strong>
                {item.id === "deepseek" && <small>推荐</small>}
              </label>
            ))}
          </fieldset>

          {preset ? (
            <div className={styles.providerInfo}>
              {preset.note && <p>{preset.note}</p>}
              <div>
                <a href={preset.keyUrl} target="_blank" rel="noreferrer">去获取 API Key <ExternalLink size={13} aria-hidden="true" /></a>
                <a href={preset.pricingUrl} target="_blank" rel="noreferrer">计费说明 <ExternalLink size={13} aria-hidden="true" /></a>
              </div>
            </div>
          ) : (
            <p className={styles.providerInfo}>自定义服务需由站点部署者先添加可信域名，再填写对应地址。</p>
          )}

          <div className={styles.field}>
            <label htmlFor={`${id}-key`}>API Key <span>{draft.rememberKey ? "将保存在本浏览器" : "仅保留在本次会话"}</span></label>
            <div className={styles.secretInput}>
              <input
                id={`${id}-key`} name="apiKey" type={visible ? "text" : "password"} value={draft.apiKey}
                onChange={(event) => update("apiKey", event.target.value)} placeholder="sk-…"
                autoComplete="off" autoCapitalize="none" spellCheck={false} maxLength={4096} disabled={busy}
                aria-invalid={!!errors.apiKey} aria-describedby={errors.apiKey ? `${id}-key-error` : undefined}
              />
              <button type="button" className={styles.visibilityButton} aria-label={visible ? "隐藏 API Key" : "显示 API Key"} aria-pressed={visible} onClick={() => setVisible((value) => !value)}>
                {visible ? <EyeOff size={18} aria-hidden="true" /> : <Eye size={18} aria-hidden="true" />}
              </button>
            </div>
            {errors.apiKey && <p id={`${id}-key-error`} className={styles.fieldError}>{errors.apiKey}</p>}
            <label className={styles.checkbox}>
              <input type="checkbox" checked={!!draft.rememberKey} onChange={(event) => update("rememberKey", event.target.checked)} disabled={busy} />
              在本浏览器记住 Key
            </label>
            {draft.rememberKey && (
              <p className={styles.warning}>Key 会以明文存进这个网站的 localStorage。只在自己的设备上开启；同一浏览器里的扩展或脚本可能读到它。</p>
            )}
          </div>

          <div className={styles.field}>
            <label htmlFor={`${id}-model`}>模型名称 <span>Model ID</span></label>
            <div className={styles.inlineRow}>
              <input
                id={`${id}-model`} name="model" list={`${id}-models`} value={draft.model}
                onChange={(event) => update("model", event.target.value)}
                placeholder={suggestions[0] ?? "点右侧按钮获取，或手动填写"}
                maxLength={160} autoComplete="off" autoCapitalize="none" spellCheck={false} disabled={busy}
                aria-invalid={!!errors.model} aria-describedby={errors.model ? `${id}-model-error` : undefined}
              />
              <datalist id={`${id}-models`}>{suggestions.map((model) => <option key={model} value={model} />)}</datalist>
              <button type="button" className="secondary-button" onClick={listModels} disabled={busy || loading}>
                {loading ? <LoaderCircle size={16} className="spin" aria-hidden="true" /> : <ListRestart size={16} aria-hidden="true" />}
                {loading ? "获取中…" : "获取模型列表"}
              </button>
            </div>
            {errors.model && <p id={`${id}-model-error`} className={styles.fieldError}>{errors.model}</p>}
            {!!models.length && (
              <div className={styles.modelChips} aria-label="可用模型">
                {models.slice(0, 40).map((model) => (
                  <button key={model} type="button" data-selected={draft.model === model} onClick={() => update("model", model)}>{model}</button>
                ))}
              </div>
            )}
          </div>

          <div className={styles.formGrid}>
            <div className={styles.field}>
              <label htmlFor={`${id}-name`}>配置名称</label>
              <input id={`${id}-name`} name="name" value={draft.name} onChange={(event) => update("name", event.target.value)}
                maxLength={60} placeholder={preset?.name ?? "我的模型"} autoComplete="off" disabled={busy}
                aria-invalid={!!errors.name} aria-describedby={errors.name ? `${id}-name-error` : undefined} />
              {errors.name && <p id={`${id}-name-error`} className={styles.fieldError}>{errors.name}</p>}
            </div>
            <div className={styles.field}>
              <label htmlFor={`${id}-url`}>服务地址 <span>Base URL</span></label>
              <input id={`${id}-url`} name="baseUrl" type="url" value={draft.baseUrl} onChange={(event) => update("baseUrl", event.target.value)}
                placeholder="https://…/v1" maxLength={2048} autoComplete="off" spellCheck={false}
                readOnly={!!preset} disabled={busy}
                aria-invalid={!!errors.baseUrl} aria-describedby={errors.baseUrl ? `${id}-url-error` : undefined} />
              {errors.baseUrl && <p id={`${id}-url-error`} className={styles.fieldError}>{errors.baseUrl}</p>}
            </div>
          </div>

          {feedback && (
            <p className={styles.feedback} data-kind={feedback.kind} role={feedback.kind === "error" ? "alert" : "status"}>
              {feedback.kind === "success" && <Check size={16} aria-hidden="true" />}{feedback.text}
            </p>
          )}

          <div className={styles.formActions}>
            <button type="submit" className="primary-button" disabled={busy || loading}>保存并使用</button>
          </div>
          <p className={styles.testHint}>Key 默认只保留在本次会话。勾选「记住 Key」才会保存在本浏览器。请求经本站服务端转发到所选服务商；服务端不保存、不记录 Key，调用费用从你的服务商账户扣除。留空 Key 时使用本地示例。</p>

          {isSaved && (
            <div className={styles.removeConfig}>
              {removeConfirm ? (
                <div role="group" aria-label="确认移除">
                  <span>移除「{draft.name}」及其 Key？</span>
                  <button type="button" className={`text-button ${styles.danger}`} onClick={() => { reset(); onRemove(draft.id); }}>确认移除</button>
                  <button type="button" className="text-button" onClick={() => setRemoveConfirm(false)}>取消</button>
                </div>
              ) : (
                <button type="button" className={`text-button ${styles.danger}`} onClick={() => setRemoveConfirm(true)} disabled={busy}>
                  <Trash2 size={15} aria-hidden="true" /> 移除这份配置
                </button>
              )}
            </div>
          )}
        </form>
      </div>
    </section>
  );
}
