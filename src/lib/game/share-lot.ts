import { lotByNumber, lotInscription, type Lot, type LotLevel } from "../ritual/lots";
import { lotDetails } from "./lot-details";
import { formatShareQuestion } from "./share-tarot";
import type { Visit } from "./visit";

export const SHANGSHANG_AVATAR_SRC = "/art/share/shangshang-avatar.webp";
export const LOT_SLIP_SRC = "/art/pavilion/slip.webp";
export const LOT_STICK_SRC = "/art/ritual-v1/lot-stick.webp";

export type LotShareStyle = "elaborate" | "simple";

export interface LotShareTheme {
  bgSrc: string;
  baseBg: string;
  accent: string;
  goldAccent: string;
  questionColor: string;
  ink: string;
  subtext: string;
  plaqueBg: string;
  plaqueBorder: string;
  simpleGlow: string;
}

export const LOT_SHARE_THEMES: Record<LotLevel, LotShareTheme> = {
  上上: {
    bgSrc: "/art/share/lot/bg-01-shangshang.webp",
    baseBg: "#f4e5c8",
    accent: "#9e2d1d",
    goldAccent: "#b78b46",
    questionColor: "#5c4430",
    ink: "#26160d",
    subtext: "#544030",
    plaqueBg: "rgba(252, 247, 236, 0.94)",
    plaqueBorder: "rgba(158, 45, 29, 0.36)",
    simpleGlow: "rgba(255, 168, 86, 0.22)",
  },
  上: {
    bgSrc: "/art/share/lot/bg-02-shang.webp",
    baseBg: "#f6ead2",
    accent: "#a94333",
    goldAccent: "#b89050",
    questionColor: "#5a4635",
    ink: "#271810",
    subtext: "#554234",
    plaqueBg: "rgba(253, 248, 239, 0.94)",
    plaqueBorder: "rgba(169, 67, 51, 0.34)",
    simpleGlow: "rgba(250, 146, 98, 0.20)",
  },
  中: {
    bgSrc: "/art/share/lot/bg-03-zhong.webp",
    baseBg: "#f1ebd9",
    accent: "#6e5538",
    goldAccent: "#9a825a",
    questionColor: "#4f4a3f",
    ink: "#231e18",
    subtext: "#4c473d",
    plaqueBg: "rgba(250, 248, 241, 0.94)",
    plaqueBorder: "rgba(110, 85, 56, 0.34)",
    simpleGlow: "rgba(202, 152, 134, 0.16)",
  },
  下: {
    bgSrc: "/art/share/lot/bg-04-xia.webp",
    baseBg: "#e7e2d6",
    accent: "#5e5043",
    goldAccent: "#8a7d6d",
    questionColor: "#48433c",
    ink: "#221e1a",
    subtext: "#4c463e",
    plaqueBg: "rgba(247, 245, 240, 0.93)",
    plaqueBorder: "rgba(94, 80, 67, 0.34)",
    simpleGlow: "rgba(202, 146, 96, 0.14)",
  },
  下下: {
    bgSrc: "/art/share/lot/bg-05-xiaxia.webp",
    baseBg: "#e9eeef",
    accent: "#365063",
    goldAccent: "#6c8290",
    questionColor: "#3c4b56",
    ink: "#1a252e",
    subtext: "#42525e",
    plaqueBg: "rgba(247, 250, 251, 0.94)",
    plaqueBorder: "rgba(54, 80, 99, 0.36)",
    simpleGlow: "rgba(112, 154, 212, 0.18)",
  },
};

function stripClosingPunct(text: string): string {
  return text.replace(/[，,、；;：:\s]+$/u, "");
}

function stripEndPunct(text: string): string {
  return text.trim().replace(/[。！？!?…，,、；;：:\s]+$/u, "");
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

function stripSurroundingQuotes(text: string): string {
  return text.trim().replace(/^[“「『"']+|[”」』"']+$/gu, "").trim();
}

const DIRECT_VOICE_PATTERN =
  /正好|稳|别急|先|这回|放心|当心|趁|松口气|有戏|看得清|算得上|值得|收心|别|留神|顺风|机会|底气/u;

function trimQuoteToLimit(raw: string, maxChars = 26): string {
  const cleaned = ensureSentenceEnd(stripSurroundingQuotes(raw));
  if (charLen(cleaned) <= maxChars) return cleaned;
  const clauses = cleaned
    .split(/[，；]/u)
    .map((c) => c.trim())
    .filter(Boolean);
  const picked =
    clauses.find((c) => DIRECT_VOICE_PATTERN.test(c) && charLen(c) >= 8 && charLen(c) <= maxChars - 1) ??
    clauses.find((c) => charLen(c) >= 8 && charLen(c) <= maxChars - 1) ??
    clauses.find((c) => charLen(c) >= 5 && charLen(c) <= maxChars - 1) ??
    truncateText(cleaned, maxChars);
  return ensureSentenceEnd(stripSurroundingQuotes(picked));
}

function assembleWhisper(remaining: string[], maxChars = 44): string {
  let whisper = "";
  for (const s of remaining) {
    const clean = ensureSentenceEnd(s);
    if (!clean) continue;
    const next = whisper ? `${whisper}${clean}` : clean;
    if (charLen(next) <= maxChars) {
      whisper = next;
    } else if (!whisper) {
      whisper = truncateText(clean, maxChars);
      break;
    } else {
      break;
    }
  }
  return whisper;
}

/**
 * Extract Shangshang's crisp headline quote (<= 26 chars) and short supporting
 * whisper (<= 44 chars) for the dialogue plaque.
 */
export function extractShangshangDialogue(visit: Visit): { quote: string; whisper: string } {
  if (visit.outcome.method !== "lot") {
    return { quote: "", whisper: "" };
  }
  const lot = lotByNumber(visit.outcome.number);
  if (!lot) {
    return { quote: "", whisper: "" };
  }

  const isAi = !visit.isDemo && visit.content.trim().length > 0;
  const sourceText = isAi ? visit.content.trim() : lot.reading.trim();
  const sentences = splitSentences(sourceText.replace(/\n+/g, " "));

  if (!sentences.length) {
    const fallback = trimQuoteToLimit(lot.reading || lot.poem[0], 26);
    return { quote: fallback, whisper: "" };
  }

  if (!isAi) {
    const quote = trimQuoteToLimit(sentences[0], 26);
    const whisper = assembleWhisper(sentences.slice(1), 44);
    return { quote, whisper };
  }

  let bestIdx = 0;
  let bestScore = -Infinity;
  sentences.forEach((sentence, idx) => {
    const clean = stripSurroundingQuotes(sentence);
    const len = charLen(clean);
    const isQuestion = /[？?]$/u.test(clean);
    let score = 0;
    if (!isQuestion) score += 20;
    if (len >= 8 && len <= 22) score += 30;
    else if (len >= 6 && len <= 26) score += 24;
    else if (len > 26) score -= (len - 26) * 0.85;
    else score -= (8 - len) * 1.5;
    if (DIRECT_VOICE_PATTERN.test(clean)) score += 14;
    // Slight preference for opening or closing takeaway sentences.
    if (idx === 0 || idx === sentences.length - 1) score += 10;
    if (score > bestScore) {
      bestScore = score;
      bestIdx = idx;
    }
  });

  const quote = trimQuoteToLimit(sentences[bestIdx], 26);
  const remaining = sentences.filter((_, i) => i !== bestIdx);
  const whisper = assembleWhisper(remaining, 44);
  return { quote, whisper };
}

/**
 * Merge quote and whisper into a cohesive single paragraph (<= 72 chars)
 * with no verbatim duplication and clean closing punctuation for the simple card.
 */
export function buildLotSimpleReading(quote: string, whisper: string, maxChars = 72): string {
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
    const merged = `${endQuote}${endWhisper}`;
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

export interface LotShareData {
  lot: Lot;
  inscription: string;
  gradeLabel: string;
  storyKind: "典故" | "借典";
  storyTitle: string;
  metaLine: string;
  poemSummary: string;
  quote: string;
  whisper: string;
  simpleReading: string;
  questionLine: string;
  showQuestion: boolean;
  theme: LotShareTheme;
  slipSrc: string;
  stickSrc: string;
  avatarSrc: string;
  filename: string;
}

export function buildLotShareData(visit: Visit, showQuestion: boolean): LotShareData | null {
  if (visit.outcome.method !== "lot") return null;
  const lot = lotByNumber(visit.outcome.number);
  if (!lot) return null;

  const detail = lotDetails[lot.number];
  const inscription = lotInscription(lot.number);
  const gradeLabel = lot.grade ? `${lot.grade}签` : "";
  const storyKind = detail?.related ? "借典" : "典故";
  const storyTitle = detail?.story[0] ?? "";
  const storySegment = storyTitle ? `${storyKind}「${storyTitle}」` : "";
  const metaLine = [gradeLabel || inscription, storySegment].filter(Boolean).join(" · ");
  const poemSummary = `${lot.poem[0]}，${lot.poem[1]}。`;
  const { quote, whisper } = extractShangshangDialogue(visit);
  const simpleReading = buildLotSimpleReading(quote, whisper);
  const theme = LOT_SHARE_THEMES[lot.level] ?? LOT_SHARE_THEMES["中"];

  return {
    lot,
    inscription,
    gradeLabel,
    storyKind,
    storyTitle,
    metaLine,
    poemSummary,
    quote,
    whisper,
    simpleReading,
    questionLine: formatShareQuestion(visit),
    showQuestion,
    theme,
    slipSrc: LOT_SLIP_SRC,
    stickSrc: LOT_STICK_SRC,
    avatarSrc: SHANGSHANG_AVATAR_SRC,
    filename: `上玄月-上上-${inscription}${gradeLabel ? `-${gradeLabel}` : ""}.png`,
  };
}
