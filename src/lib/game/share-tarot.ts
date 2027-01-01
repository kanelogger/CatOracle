import { TAROT_ARTWORK } from "../ritual/artwork";
import { TAROT, type TarotCard } from "../ritual/tarot";
import { explain } from "./explain";
import { baseMeaning, meaningKeywords } from "./tarot-meanings";
import type { Visit } from "./visit";

export const YUEJIAN_AVATAR_SRC = "/art/share/yuejian-avatar.webp";

export type TarotShareStyle = "elaborate" | "simple";

export interface TarotShareTheme {
  bgSrc: string;
  baseBg: string;
  scrimRgb: string;
  dialogBg: string;
  accent: string;
  subtext: string;
  keyword: string;
  cardGlow: string;
}

const SLUGS = [
  "fool",
  "magician",
  "high-priestess",
  "empress",
  "emperor",
  "hierophant",
  "lovers",
  "chariot",
  "strength",
  "hermit",
  "wheel-of-fortune",
  "justice",
  "hanged-man",
  "death",
  "temperance",
  "devil",
  "tower",
  "star",
  "moon",
  "sun",
  "judgement",
  "world",
] as const;

type PaletteSpec = Omit<TarotShareTheme, "bgSrc">;

const PALETTES: Record<
  "dawn" | "magician" | "lapis" | "empress" | "crimson" | "emerald" | "rose" | "mist" | "amber" | "teal" | "obsidian" | "storm" | "star" | "sun",
  PaletteSpec
> = {
  dawn: {
    baseBg: "#121024",
    scrimRgb: "16, 12, 30",
    dialogBg: "rgba(16, 12, 30, 0.84)",
    accent: "#f3daa6",
    subtext: "#dfd8f0",
    keyword: "#f0d39d",
    cardGlow: "rgba(232, 184, 134, 0.24)",
  },
  magician: {
    baseBg: "#170e26",
    scrimRgb: "20, 11, 34",
    dialogBg: "rgba(20, 11, 34, 0.84)",
    accent: "#f4d79e",
    subtext: "#e2d4f0",
    keyword: "#f1cf9b",
    cardGlow: "rgba(196, 146, 224, 0.22)",
  },
  lapis: {
    baseBg: "#070d1e",
    scrimRgb: "6, 11, 24",
    dialogBg: "rgba(6, 11, 24, 0.82)",
    accent: "#f0d7a6",
    subtext: "#d0dcf2",
    keyword: "#ecd3a0",
    cardGlow: "rgba(154, 190, 255, 0.2)",
  },
  empress: {
    baseBg: "#1a0b12",
    scrimRgb: "20, 9, 14",
    dialogBg: "rgba(20, 10, 15, 0.84)",
    accent: "#f5d599",
    subtext: "#ecd4aa",
    keyword: "#f2d4a5",
    cardGlow: "rgba(242, 186, 114, 0.24)",
  },
  crimson: {
    baseBg: "#180a0c",
    scrimRgb: "22, 8, 10",
    dialogBg: "rgba(22, 8, 10, 0.85)",
    accent: "#f3cfa0",
    subtext: "#ebd3c9",
    keyword: "#f0c994",
    cardGlow: "rgba(226, 138, 102, 0.24)",
  },
  emerald: {
    baseBg: "#081713",
    scrimRgb: "7, 20, 16",
    dialogBg: "rgba(7, 20, 16, 0.84)",
    accent: "#efd59f",
    subtext: "#cde4da",
    keyword: "#ead09a",
    cardGlow: "rgba(122, 204, 174, 0.2)",
  },
  rose: {
    baseBg: "#1d0f18",
    scrimRgb: "24, 12, 20",
    dialogBg: "rgba(24, 12, 20, 0.84)",
    accent: "#f6d7b0",
    subtext: "#efd7e2",
    keyword: "#f2cfad",
    cardGlow: "rgba(235, 160, 176, 0.24)",
  },
  mist: {
    baseBg: "#0f151f",
    scrimRgb: "12, 17, 26",
    dialogBg: "rgba(12, 17, 26, 0.84)",
    accent: "#ebd5a8",
    subtext: "#ced8e3",
    keyword: "#e6cfa0",
    cardGlow: "rgba(166, 196, 212, 0.2)",
  },
  amber: {
    baseBg: "#1b1109",
    scrimRgb: "24, 14, 7",
    dialogBg: "rgba(24, 14, 7, 0.84)",
    accent: "#f7d79a",
    subtext: "#f0ddc2",
    keyword: "#f4cf91",
    cardGlow: "rgba(245, 186, 104, 0.24)",
  },
  teal: {
    baseBg: "#08181b",
    scrimRgb: "7, 21, 24",
    dialogBg: "rgba(7, 21, 24, 0.84)",
    accent: "#f0d7a2",
    subtext: "#cde4e6",
    keyword: "#ebd09a",
    cardGlow: "rgba(116, 202, 208, 0.2)",
  },
  obsidian: {
    baseBg: "#0d0d14",
    scrimRgb: "10, 10, 16",
    dialogBg: "rgba(10, 10, 16, 0.86)",
    accent: "#ebd4a8",
    subtext: "#d6d4dc",
    keyword: "#e6cea0",
    cardGlow: "rgba(218, 196, 162, 0.18)",
  },
  storm: {
    baseBg: "#0a0d1a",
    scrimRgb: "8, 11, 22",
    dialogBg: "rgba(8, 11, 22, 0.85)",
    accent: "#f2d69f",
    subtext: "#cfd6ed",
    keyword: "#edd098",
    cardGlow: "rgba(148, 174, 242, 0.22)",
  },
  star: {
    baseBg: "#0c1026",
    scrimRgb: "10, 14, 34",
    dialogBg: "rgba(10, 14, 34, 0.84)",
    accent: "#f2dba8",
    subtext: "#d4dff7",
    keyword: "#edd2a0",
    cardGlow: "rgba(164, 196, 255, 0.24)",
  },
  sun: {
    baseBg: "#1e100a",
    scrimRgb: "26, 13, 8",
    dialogBg: "rgba(26, 13, 8, 0.84)",
    accent: "#fad996",
    subtext: "#f5dec1",
    keyword: "#f7d28b",
    cardGlow: "rgba(255, 204, 108, 0.26)",
  },
};

const CARD_PALETTES: (keyof typeof PALETTES)[] = [
  "dawn",     // 00 Fool
  "magician", // 01 Magician
  "lapis",    // 02 High Priestess
  "empress",  // 03 Empress
  "crimson",  // 04 Emperor
  "emerald",  // 05 Hierophant
  "rose",     // 06 Lovers
  "lapis",    // 07 Chariot
  "amber",    // 08 Strength
  "mist",     // 09 Hermit
  "magician", // 10 Wheel of Fortune
  "teal",     // 11 Justice
  "mist",     // 12 Hanged Man
  "obsidian", // 13 Death
  "teal",     // 14 Temperance
  "crimson",  // 15 Devil
  "storm",    // 16 Tower
  "star",     // 17 Star
  "lapis",    // 18 Moon
  "sun",      // 19 Sun
  "dawn",     // 20 Judgement
  "emerald",  // 21 World
];

export const TAROT_SHARE_THEMES: TarotShareTheme[] = SLUGS.map((slug, index) => ({
  bgSrc: `/art/share/tarot/bg-${String(index).padStart(2, "0")}-${slug}.webp`,
  ...PALETTES[CARD_PALETTES[index]],
}));

export function formatShareDate(visit: Pick<Visit, "date" | "createdAt">): string {
  if (visit.date && /^\d{4}-\d{2}-\d{2}$/.test(visit.date)) {
    return visit.date.replace(/-/g, ".");
  }
  const d = new Date(visit.createdAt);
  if (Number.isNaN(d.getTime())) return "";
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}.${m}.${day}`;
}

export function formatShareQuestion(visit: Pick<Visit, "question" | "date" | "createdAt">, maxChars = 24): string {
  const date = formatShareDate(visit);
  const clean = visit.question.trim().replace(/\s+/g, " ");
  const chars = Array.from(clean);
  const q = chars.length > maxChars ? chars.slice(0, maxChars).join("") + "…" : clean;
  if (date && q) return `${date} · ${q}`;
  return q || date;
}

function stripClosingPunct(text: string): string {
  return text.replace(/[，,、；;：:\s]+$/u, "");
}

function ensureSentenceEnd(text: string): string {
  const trimmed = stripClosingPunct(text.trim());
  if (!trimmed) return "";
  return /[。！？!?…]$/u.test(trimmed) ? trimmed : `${trimmed}。`;
}

function charLen(text: string): number {
  return Array.from(text).length;
}

function truncateText(text: string, maxChars: number): string {
  const chars = Array.from(text.trim());
  if (chars.length <= maxChars) return text.trim();
  const slice = chars.slice(0, maxChars - 1).join("");
  const lastBreak = Math.max(slice.lastIndexOf("，"), slice.lastIndexOf("；"), slice.lastIndexOf("、"));
  if (lastBreak >= Math.floor(maxChars * 0.55)) {
    return stripClosingPunct(slice.slice(0, lastBreak)) + "…";
  }
  return stripClosingPunct(slice) + "…";
}

function splitSentences(text: string): string[] {
  return text
    .split(/(?<=[。！？!?])/u)
    .map((s) => s.trim())
    .filter(Boolean);
}

/** Extract a concise single-line summary from the reference base meaning. */
export function summarizeBaseMeaning(index: number, reversed: boolean, maxChars = 34): string {
  const raw = baseMeaning({ index }, reversed).trim();
  const sentences = splitSentences(raw);
  const first = (sentences[0] ?? raw).trim();
  if (charLen(first) <= maxChars) return ensureSentenceEnd(first);

  // Drop verbose openings like "正位的愚者牌预示着" so the core meaning fits cleanly.
  const stripped = first
    .replace(/^(?:正位|逆位)?(?:的)?[^，。！？]{1,8}(?:正位|逆位)(?:时)?[，,]?(?:其)?/u, "")
    .replace(/^(?:预示着|象征着|揭示了|暗示着|标志着|意指|结合[^，。]+，)/u, "")
    .trim();
  const candidate = stripped || first;
  if (charLen(candidate) <= maxChars) return ensureSentenceEnd(candidate);

  const clauses = candidate
    .split(/[，；]/u)
    .map((c) => c.trim())
    .filter(Boolean);
  let out = "";
  for (const clause of clauses) {
    const next = out ? `${out}，${clause}` : clause;
    if (charLen(next) > maxChars - 1) break;
    out = next;
  }
  if (charLen(out) >= 8) return ensureSentenceEnd(out);
  return truncateText(candidate, maxChars);
}

function stripSurroundingQuotes(text: string): string {
  return text.trim().replace(/^[“「『"']+|[”」』"']+$/gu, "").trim();
}

/**
 * Pick one resonant headline quote (10–24 chars ideally, non-question preferred)
 * plus a short 1–2 sentence whisper for Yuejian's dialogue plaque.
 */
export function extractYuejianDialogue(visit: Visit): { quote: string; whisper: string } {
  if (visit.outcome.method !== "tarot") {
    return { quote: "", whisper: "" };
  }
  const sourceText =
    !visit.isDemo && visit.content.trim()
      ? visit.content.trim()
      : (() => {
          const local = explain(visit.question, visit.outcome);
          const parts = local.split(/\n\s*\n/).map((p) => p.trim()).filter(Boolean);
          // Skip the first paragraph which only repeats the card caption & illustration note.
          return parts.length > 1 ? parts.slice(1).join("\n\n") : local;
        })();

  const sentences = splitSentences(sourceText.replace(/\n+/g, " "));
  if (!sentences.length) {
    const fallback = summarizeBaseMeaning(visit.outcome.index, visit.outcome.reversed, 26);
    return { quote: stripSurroundingQuotes(fallback), whisper: "" };
  }

  // Score sentences to prefer punchy reflective statements over questions or overly long lines.
  const soulPattern = /别|不必|心意|自己|温柔|清醒|留给|放手|值得|真正|慢慢|听听/u;
  let bestIdx = 0;
  let bestScore = -Infinity;
  sentences.forEach((sentence, idx) => {
    const clean = stripSurroundingQuotes(sentence);
    const len = charLen(clean);
    const isQuestion = /[？?]$/u.test(clean);
    let score = 0;
    if (!isQuestion) score += 20;
    if (len >= 10 && len <= 22) score += 30;
    else if (len >= 8 && len <= 28) score += 24;
    else if (len > 28) score -= (len - 28) * 0.8;
    else score -= (10 - len) * 1.5;
    // Slight preference for later closing lines which tend to carry the takeaway.
    score += (idx / Math.max(1, sentences.length - 1)) * 16;
    if (soulPattern.test(clean)) score += 12;
    if (score > bestScore) {
      bestScore = score;
      bestIdx = idx;
    }
  });

  let quote = stripSurroundingQuotes(sentences[bestIdx]);
  if (charLen(quote) > 26) {
    const clauses = quote
      .split(/[，；]/u)
      .map((c) => c.trim())
      .filter(Boolean);
    const picked =
      clauses.find((c) => soulPattern.test(c) && charLen(c) >= 8 && charLen(c) <= 24) ??
      clauses.find((c) => charLen(c) >= 10 && charLen(c) <= 22) ??
      clauses.find((c) => charLen(c) >= 6 && charLen(c) <= 25) ??
      truncateText(quote, 24);
    quote = ensureSentenceEnd(stripSurroundingQuotes(picked));
  }

  // Build whisper from neighboring/remaining sentences, capped cleanly to <= 44 chars.
  const remaining = sentences
    .map((s, i) => ({ s: s.trim(), i }))
    .filter(({ i }) => i !== bestIdx);
  let whisper = "";
  for (const { s } of remaining) {
    const next = whisper ? `${whisper}${s}` : s;
    if (charLen(next) <= 44) {
      whisper = next;
    } else if (!whisper) {
      whisper = truncateText(s, 44);
      break;
    } else {
      break;
    }
  }

  return { quote, whisper };
}

function stripEndPunct(text: string): string {
  return text.trim().replace(/[。！？!?…，,、；;：:\s]+$/u, "");
}

/**
 * Merge whisper and quote into a cohesive single-paragraph reading (<= 72 chars)
 * with no verbatim duplication and clean closing punctuation for the simple card.
 */
function buildSimpleReading(quote: string, whisper: string, maxChars = 72): string {
  const cleanQuote = stripSurroundingQuotes(quote).trim();
  const cleanWhisper = whisper.trim();

  if (!cleanQuote && !cleanWhisper) return "";
  if (!cleanQuote) return truncateText(ensureSentenceEnd(cleanWhisper), maxChars);
  if (!cleanWhisper) return truncateText(ensureSentenceEnd(cleanQuote), maxChars);

  const qCore = stripEndPunct(cleanQuote);
  const wCore = stripEndPunct(cleanWhisper);
  if (wCore && cleanQuote.includes(wCore)) {
    return truncateText(ensureSentenceEnd(cleanQuote), maxChars);
  }
  if (qCore && cleanWhisper.includes(qCore)) {
    return truncateText(ensureSentenceEnd(cleanWhisper), maxChars);
  }

  const endQuote = ensureSentenceEnd(cleanQuote);
  const endWhisper = ensureSentenceEnd(cleanWhisper);

  if (!cleanWhisper.endsWith("…")) {
    const merged = `${endWhisper}${endQuote}`;
    if (charLen(merged) <= maxChars) return merged;
  }

  let out = charLen(endQuote) <= maxChars ? endQuote : truncateText(endQuote, maxChars);
  if (out.endsWith("…")) return out;

  const whisperSentences = splitSentences(cleanWhisper);
  for (const raw of whisperSentences) {
    const s = raw.trim();
    if (!s || s.endsWith("…")) continue;
    const sCore = stripEndPunct(s);
    if (!sCore || out.includes(sCore)) continue;
    const candidate = `${out}${ensureSentenceEnd(s)}`;
    if (charLen(candidate) <= maxChars) {
      out = candidate;
    } else {
      break;
    }
  }
  return out;
}

export interface TarotShareData {
  card: TarotCard;
  reversed: boolean;
  orientation: "正位" | "逆位";
  keywords: string;
  baseSummary: string;
  quote: string;
  whisper: string;
  simpleReading: string;
  questionLine: string;
  showQuestion: boolean;
  theme: TarotShareTheme;
  artwork: (typeof TAROT_ARTWORK)[number];
  avatarSrc: string;
  filename: string;
}

export function buildTarotShareData(visit: Visit, showQuestion: boolean): TarotShareData | null {
  if (visit.outcome.method !== "tarot") return null;
  const { index, reversed } = visit.outcome;
  const card = TAROT[index];
  const artwork = TAROT_ARTWORK[index] ?? TAROT_ARTWORK[0];
  const theme = TAROT_SHARE_THEMES[index] ?? TAROT_SHARE_THEMES[18];
  const orientation = reversed ? "逆位" : "正位";
  const keywords = meaningKeywords(card, reversed).replace(/\s*\/\s*/g, " · ");
  const baseSummary = summarizeBaseMeaning(index, reversed);
  const { quote, whisper } = extractYuejianDialogue(visit);
  const simpleReading = buildSimpleReading(quote, whisper);
  return {
    card,
    reversed,
    orientation,
    keywords,
    baseSummary,
    quote,
    whisper,
    simpleReading,
    questionLine: formatShareQuestion(visit),
    showQuestion,
    theme,
    artwork,
    avatarSrc: YUEJIAN_AVATAR_SRC,
    filename: `上玄月-月见-${card.name}-${orientation}.png`,
  };
}
