import { isStoredDate } from "../client";
import { isRecord, MAX_ANSWER, parseOutcome, validQuestion, type Visit } from "./visit";

const KEY = "catoracle.visits.v1";
const LIMIT = 20;
const MAX_STORAGE = 2_500_000;

function text(value: unknown, max: number): value is string {
  return typeof value === "string" && value.length <= max && !!value.trim();
}

function sanitize(value: unknown): Visit | undefined {
  if (!isRecord(value)) return;
  const { id, question, date, content, modelName, createdAt, isDemo, partial } = value;
  const outcome = parseOutcome(value.outcome);
  // Local tarot draws use the two atlas meanings, with no separate reply to store.
  const meaningsOnly = outcome?.method === "tarot" && isDemo === true && !partial && content === "";
  if (
    !outcome ||
    !text(id, 100) ||
    !validQuestion(question) ||
    (!meaningsOnly && !text(content, MAX_ANSWER)) ||
    !text(modelName, 200) ||
    !text(createdAt, 40) ||
    !Number.isFinite(Date.parse(createdAt)) ||
    typeof isDemo !== "boolean" ||
    (partial !== undefined && typeof partial !== "boolean") ||
    (date !== undefined && !isStoredDate(date))
  )
    return;
  return {
    id,
    question,
    content,
    modelName,
    createdAt: new Date(createdAt).toISOString(),
    isDemo,
    outcome,
    ...(date ? { date } : {}),
    ...(partial !== undefined ? { partial } : {}),
  };
}

function fromStorage(storage: Storage): Visit[] {
  const raw = storage.getItem(KEY);
  if (!raw || raw.length > MAX_STORAGE) return [];
  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch {
    return [];
  }
  if (!Array.isArray(parsed)) return [];
  const visits: Visit[] = [];
  for (const entry of parsed.slice(0, 100)) {
    const item = sanitize(entry);
    if (item && !visits.some((v) => v.id === item.id)) visits.push(item);
    if (visits.length === LIMIT) break;
  }
  return visits;
}

export function readVisits(): Visit[] {
  try {
    return fromStorage(window.localStorage);
  } catch {
    return [];
  }
}

export function saveVisit(visit: Visit): boolean {
  try {
    const item = sanitize(visit);
    if (!item) return false;
    const storage = window.localStorage;
    const others = fromStorage(storage).filter((v) => v.id !== item.id);
    const raw = JSON.stringify([item, ...others].slice(0, LIMIT));
    if (raw.length > MAX_STORAGE) return false;
    storage.setItem(KEY, raw);
    return true;
  } catch {
    return false;
  }
}
