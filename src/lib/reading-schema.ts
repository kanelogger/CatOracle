import { parse as parsePartial, Allow } from "partial-json";

export const VERDICTS = ["大吉", "吉", "小吉", "平", "小凶", "凶"] as const;
export type Verdict = (typeof VERDICTS)[number];

export const ART_KEYS = ["ziwei", "qimen", "meihua", "astro", "tarot"] as const;
export type ArtKey = (typeof ART_KEYS)[number];

export const ART_NAMES: Record<ArtKey, string> = {
  ziwei: "紫微斗数",
  qimen: "奇门遁甲",
  meihua: "梅花易数",
  astro: "占星术",
  tarot: "塔罗牌",
};

export interface ArtReading {
  key: ArtKey;
  headline: string;
  text: string;
}

export interface OracleReading {
  verdict: Verdict;
  title: string;
  summary: string;
  arts: ArtReading[];
  poem: string[];
  advice: string;
  lucky?: { color?: string; direction?: string; hour?: string };
}

export type PartialReading = Partial<Omit<OracleReading, "arts" | "lucky">> & {
  arts?: Partial<ArtReading>[];
  lucky?: OracleReading["lucky"];
};

const LIMIT = 2_000;

function str(value: unknown, max = LIMIT): string | undefined {
  return typeof value === "string" && value.trim() ? value.trim().slice(0, max) : undefined;
}

/** Removes a ```json fence or leading chatter some models add despite instructions. */
export function extractJson(raw: string): string {
  const start = raw.indexOf("{");
  if (start < 0) return "";
  let body = raw.slice(start);
  const fence = body.lastIndexOf("```");
  if (fence > 0) body = body.slice(0, fence);
  return body.trim();
}

function shape(value: unknown): PartialReading {
  if (!value || typeof value !== "object" || Array.isArray(value)) return {};
  const data = value as Record<string, unknown>;
  const result: PartialReading = {};
  const verdict = str(data.verdict, 8);
  if (verdict && (VERDICTS as readonly string[]).includes(verdict)) result.verdict = verdict as Verdict;
  const title = str(data.title, 120);
  if (title) result.title = title;
  const summary = str(data.summary);
  if (summary) result.summary = summary;
  const advice = str(data.advice);
  if (advice) result.advice = advice;
  if (Array.isArray(data.arts)) {
    result.arts = data.arts.flatMap((item) => {
      if (!item || typeof item !== "object") return [];
      const art = item as Record<string, unknown>;
      const key = str(art.key, 16);
      return [{
        ...(key && (ART_KEYS as readonly string[]).includes(key) ? { key: key as ArtKey } : {}),
        ...(str(art.headline, 120) ? { headline: str(art.headline, 120) } : {}),
        ...(str(art.text) ? { text: str(art.text) } : {}),
      }];
    }).slice(0, 5);
  }
  if (Array.isArray(data.poem)) {
    result.poem = data.poem.flatMap((line) => str(line, 60) ?? []).slice(0, 8);
  }
  if (data.lucky && typeof data.lucky === "object") {
    const lucky = data.lucky as Record<string, unknown>;
    result.lucky = {
      ...(str(lucky.color, 30) ? { color: str(lucky.color, 30) } : {}),
      ...(str(lucky.direction, 30) ? { direction: str(lucky.direction, 30) } : {}),
      ...(str(lucky.hour, 30) ? { hour: str(lucky.hour, 30) } : {}),
    };
  }
  return result;
}

/** Best-effort view of an unfinished stream, for progressive rendering. */
export function parsePartialReading(raw: string): PartialReading {
  const json = extractJson(raw);
  if (!json) return {};
  try {
    return shape(parsePartial(json, Allow.ALL));
  } catch {
    return {};
  }
}

/** Strict check once the stream ends; null means the UI shows the raw text instead. */
export function parseFinalReading(raw: string): OracleReading | null {
  const json = extractJson(raw);
  if (!json) return null;
  let value: unknown;
  try {
    value = JSON.parse(json);
  } catch {
    try {
      value = parsePartial(json, Allow.ALL);
    } catch {
      return null;
    }
  }
  return validateReading(shape(value));
}

/** For values read back from storage, which may be stale or tampered with. */
export function sanitizeReading(value: unknown): OracleReading | null {
  return validateReading(shape(value));
}

export function validateReading(value: PartialReading): OracleReading | null {
  const arts = (value.arts ?? []).filter(
    (art): art is ArtReading => !!art.key && !!art.headline && !!art.text,
  );
  if (!value.verdict || !value.title || !value.summary || !value.advice || !arts.length) return null;
  return {
    verdict: value.verdict,
    title: value.title,
    summary: value.summary,
    arts,
    poem: value.poem ?? [],
    advice: value.advice,
    ...(value.lucky && Object.keys(value.lucky).length ? { lucky: value.lucky } : {}),
  };
}

export function readingToMarkdown(reading: OracleReading): string {
  const lucky = reading.lucky
    ? [
        reading.lucky.color && `幸运色：${reading.lucky.color}`,
        reading.lucky.direction && `吉方：${reading.lucky.direction}`,
        reading.lucky.hour && `吉时：${reading.lucky.hour}`,
      ].filter(Boolean).join(" · ")
    : "";
  return [
    `## 【${reading.verdict}】${reading.title}`,
    reading.summary,
    reading.poem.length ? reading.poem.map((line) => `> ${line}`).join("\n") : "",
    "## 五术悄悄话",
    ...reading.arts.map((art) => `### ${ART_NAMES[art.key]} · ${art.headline}\n${art.text}`),
    "## 猫道士寄语",
    reading.advice,
    lucky,
  ].filter(Boolean).join("\n\n");
}
