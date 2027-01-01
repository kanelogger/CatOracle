import { fullName, type CoinLine, type Hexagram, type TrigramName } from "../ritual/iching";
import { changes } from "./changes";
import { bits, coinReading } from "./coin-reading";
import { formatShareQuestion } from "./share-tarot";
import type { Visit } from "./visit";

export const XUANJI_AVATAR_SRC = "/art/share/xuanji-avatar.webp";
export const COINS_JADE_SRC = "/art/pavilion/jade.webp";

export type CoinsShareStyle = "elaborate" | "simple";

export interface CoinsShareTheme {
  bgSrc: string;
  baseBg: string;
  accent: string;
  silverAccent: string;
  questionColor: string;
  ink: string;
  subtext: string;
  plaqueBg: string;
  plaqueBorder: string;
  simpleGlow: string;
}

export const COINS_SHARE_THEMES: Record<TrigramName, CoinsShareTheme> = {
  乾: {
    bgSrc: "/art/share/coins/bg-01-qian.webp",
    baseBg: "#0d0c0a",
    accent: "#e8c67c",
    silverAccent: "#c8cdd2",
    questionColor: "#d8d1c2",
    ink: "#f8ecd4",
    subtext: "#d6d1c6",
    plaqueBg: "rgba(14, 13, 12, 0.92)",
    plaqueBorder: "rgba(232, 198, 124, 0.56)",
    simpleGlow: "rgba(232, 198, 124, 0.18)",
  },
  兑: {
    bgSrc: "/art/share/coins/bg-02-dui.webp",
    baseBg: "#0d0d0c",
    accent: "#d8c394",
    silverAccent: "#d0dce2",
    questionColor: "#d4d9dc",
    ink: "#f6eee0",
    subtext: "#ced6da",
    plaqueBg: "rgba(13, 14, 14, 0.92)",
    plaqueBorder: "rgba(216, 195, 148, 0.54)",
    simpleGlow: "rgba(176, 212, 216, 0.18)",
  },
  离: {
    bgSrc: "/art/share/coins/bg-03-li.webp",
    baseBg: "#0e0c0a",
    accent: "#f0c078",
    silverAccent: "#d4c4b2",
    questionColor: "#ddd1c2",
    ink: "#faebd4",
    subtext: "#d9cec0",
    plaqueBg: "rgba(16, 13, 11, 0.92)",
    plaqueBorder: "rgba(240, 192, 120, 0.56)",
    simpleGlow: "rgba(240, 162, 92, 0.20)",
  },
  震: {
    bgSrc: "/art/share/coins/bg-04-zhen.webp",
    baseBg: "#0c0c0c",
    accent: "#ecc876",
    silverAccent: "#c2cbd4",
    questionColor: "#d5d3cc",
    ink: "#f9eed8",
    subtext: "#d2d4d6",
    plaqueBg: "rgba(13, 13, 14, 0.92)",
    plaqueBorder: "rgba(236, 200, 118, 0.56)",
    simpleGlow: "rgba(218, 190, 114, 0.18)",
  },
  巽: {
    bgSrc: "/art/share/coins/bg-05-xun.webp",
    baseBg: "#0c0d0c",
    accent: "#d8c698",
    silverAccent: "#bdd6ce",
    questionColor: "#d2dad6",
    ink: "#f6eedc",
    subtext: "#ccd6d2",
    plaqueBg: "rgba(12, 14, 13, 0.92)",
    plaqueBorder: "rgba(216, 198, 152, 0.54)",
    simpleGlow: "rgba(161, 215, 196, 0.18)",
  },
  坎: {
    bgSrc: "/art/share/coins/bg-06-kan.webp",
    baseBg: "#0b0c0e",
    accent: "#d4c298",
    silverAccent: "#b8cad8",
    questionColor: "#cfd7df",
    ink: "#f5ede0",
    subtext: "#c8d2dc",
    plaqueBg: "rgba(12, 13, 16, 0.92)",
    plaqueBorder: "rgba(212, 194, 152, 0.52)",
    simpleGlow: "rgba(128, 174, 214, 0.18)",
  },
  艮: {
    bgSrc: "/art/share/coins/bg-07-gen.webp",
    baseBg: "#0d0c0b",
    accent: "#dfba74",
    silverAccent: "#b8c0c6",
    questionColor: "#d6d0c4",
    ink: "#f8ecd4",
    subtext: "#d4d0c8",
    plaqueBg: "rgba(15, 14, 13, 0.92)",
    plaqueBorder: "rgba(223, 186, 116, 0.56)",
    simpleGlow: "rgba(161, 215, 196, 0.16)",
  },
  坤: {
    bgSrc: "/art/share/coins/bg-08-kun.webp",
    baseBg: "#0e0c0a",
    accent: "#d8b474",
    silverAccent: "#c4bcb0",
    questionColor: "#d8cfc2",
    ink: "#f7ead4",
    subtext: "#d6cec2",
    plaqueBg: "rgba(15, 13, 11, 0.92)",
    plaqueBorder: "rgba(216, 180, 116, 0.54)",
    simpleGlow: "rgba(212, 172, 112, 0.16)",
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

const XUANJI_VOICE_PATTERN =
  /底气|分寸|退一步|看清|稳住|别急|转机|先|时机|收住|落脚|留后路|底牌|值得|放手|趁|格局|进退/u;

function trimQuoteToLimit(raw: string, maxChars = 26): string {
  const cleaned = ensureSentenceEnd(stripSurroundingQuotes(raw));
  if (charLen(cleaned) <= maxChars) return cleaned;
  const clauses = cleaned
    .split(/[，；]/u)
    .map((c) => c.trim())
    .filter(Boolean);
  const picked =
    clauses.find((c) => XUANJI_VOICE_PATTERN.test(c) && charLen(c) >= 8 && charLen(c) <= maxChars - 1) ??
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

export function formatChangingSummary(movingNames: string[], extraName?: string): string {
  if (movingNames.length === 0) return "六爻皆静";
  if (movingNames.length === 6 && extraName) return `${extraName}动`;
  if (movingNames.length <= 2) return `${movingNames.join("、")}动`;
  return `${movingNames.length}爻皆动`;
}

export function summarizeJudgment(hexNumber: number, maxChars = 32): string {
  const raw = changes[hexNumber - 1]?.[0]?.trim() ?? "";
  if (!raw) return "";
  if (charLen(raw) <= maxChars) return ensureSentenceEnd(raw);
  return truncateText(raw, maxChars);
}

/**
 * Extract Xuanji's calm, incisive quote (<= 26 chars) and short supporting whisper
 * (<= 44 chars) for the obsidian-lacquer dialogue plaque.
 */
export function extractXuanjiDialogue(visit: Visit): { quote: string; whisper: string } {
  if (visit.outcome.method !== "coins") {
    return { quote: "", whisper: "" };
  }

  const isAi = !visit.isDemo && visit.content.trim().length > 0;
  if (isAi) {
    const sentences = splitSentences(visit.content.trim().replace(/\n+/g, " "));
    if (sentences.length > 0) {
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
        if (XUANJI_VOICE_PATTERN.test(clean)) score += 14;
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
  }

  const reading = coinReading(visit.outcome.lines, visit.question);
  const pool: string[] = [];
  const pushUnique = (text?: string) => {
    const clean = text?.trim();
    if (!clean) return;
    const core = stripEndPunct(clean);
    if (!core) return;
    if (pool.some((item) => stripEndPunct(item) === core)) return;
    pool.push(clean);
  };

  if (reading.resulting && reading.turn.trim()) {
    pushUnique(reading.turn);
    pushUnique(reading.start);
    pushUnique(reading.context);
    pushUnique(reading.end);
  } else {
    pushUnique(reading.start);
    pushUnique(reading.end);
  }

  const combined = pool.flatMap((block) => splitSentences(block.replace(/\n+/g, " ")));
  const uniqueSentences: string[] = [];
  for (const s of combined) {
    const core = stripEndPunct(s);
    if (!core) continue;
    if (uniqueSentences.some((existing) => stripEndPunct(existing) === core)) continue;
    uniqueSentences.push(s);
  }

  if (uniqueSentences.length === 0) {
    const fallback = trimQuoteToLimit(changes[reading.primary.number - 1][1], 26);
    return { quote: fallback, whisper: "" };
  }

  const quote = trimQuoteToLimit(uniqueSentences[0], 26);
  const qCore = stripEndPunct(quote);
  const remaining = uniqueSentences.slice(1).filter((s) => {
    const sCore = stripEndPunct(s);
    return sCore && sCore !== qCore && !qCore.includes(sCore);
  });
  const whisper = assembleWhisper(remaining, 44);
  return { quote, whisper };
}

/**
 * Merge quote and whisper into a cohesive single paragraph (<= 72 chars)
 * with no verbatim duplication and clean closing punctuation for the simple card.
 */
export function buildCoinsSimpleReading(quote: string, whisper: string, maxChars = 72): string {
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

export interface CoinsShareData {
  lines: CoinLine[];
  primary: Hexagram;
  resulting?: Hexagram;
  changing: number[];
  primaryBits: number[];
  resultingBits: number[] | null;
  primaryName: string;
  resultingName: string;
  hexPairTitle: string;
  changingLabel: string;
  metaLine: string;
  subCaption: string;
  judgmentSummary: string;
  quote: string;
  whisper: string;
  simpleReading: string;
  questionLine: string;
  showQuestion: boolean;
  theme: CoinsShareTheme;
  jadeSrc: string;
  avatarSrc: string;
  filename: string;
}

export function buildCoinsShareData(visit: Visit, showQuestion: boolean): CoinsShareData | null {
  if (visit.outcome.method !== "coins") return null;
  const reading = coinReading(visit.outcome.lines, visit.question);
  const { primary, resulting, changing, moving, extra } = reading;
  const primaryName = fullName(primary);
  const resultingName = resulting ? fullName(resulting) : "";
  const hexPairTitle = resulting ? `${primaryName} → ${resultingName}` : primaryName;
  const changingLabel = formatChangingSummary(
    moving.map((m) => m.name),
    extra?.name,
  );
  const metaLine = resulting ? `${hexPairTitle} · ${changingLabel}` : `${primaryName} · ${changingLabel}`;
  const subCaption = `第 ${primary.number} 卦 · ${primary.upper}上${primary.lower}下 · ${changingLabel}`;
  const judgmentSummary = summarizeJudgment(primary.number);
  const { quote, whisper } = extractXuanjiDialogue(visit);
  const simpleReading = buildCoinsSimpleReading(quote, whisper);
  const theme = COINS_SHARE_THEMES[primary.upper] ?? COINS_SHARE_THEMES["艮"];

  return {
    lines: visit.outcome.lines,
    primary,
    resulting,
    changing,
    primaryBits: bits(primary),
    resultingBits: resulting ? bits(resulting) : null,
    primaryName,
    resultingName,
    hexPairTitle,
    changingLabel,
    metaLine,
    subCaption,
    judgmentSummary,
    quote,
    whisper,
    simpleReading,
    questionLine: formatShareQuestion(visit),
    showQuestion,
    theme,
    jadeSrc: COINS_JADE_SRC,
    avatarSrc: XUANJI_AVATAR_SRC,
    filename: `上玄月-玄机-${primaryName}${resultingName ? `-${resultingName}` : ""}.png`,
  };
}
