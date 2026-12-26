import { isStoredDate } from "../client";
import { isRecord, MAX_ANSWER, parseOutcome, validQuestion, type Outcome, type Visit } from "./visit";

const KEY = "catoracle.visits.v1";
// Old slip numbers refer to different poems. Never reopen them under the new text.
const EDITION = 2;
const LIMIT = 20;

function obsolete(entry: unknown): boolean {
  if (!isRecord(entry) || !isRecord(entry.outcome) || entry.edition !== undefined) return false;
  return entry.outcome.method === "lot" || entry.outcome.method === "coins";
}

export function removeOldReadings() {
  try {
    const storage = window.localStorage;
    const raw = storage.getItem(KEY);
    if (!raw) return;
    const entries: unknown = JSON.parse(raw);
    if (!Array.isArray(entries)) return;
    const keep = entries.filter(entry => !obsolete(entry));
    if (keep.length !== entries.length) storage.setItem(KEY, JSON.stringify(keep));
  } catch {
    // Blocked or read-only storage: fromStorage still excludes obsolete entries.
  }
}
const MAX_STORAGE = 2_500_000;

function text(value: unknown, max: number): value is string {
  return typeof value === "string" && value.length <= max && !!value.trim();
}

// Earlier records only have line totals. Discard a damaged replay without
// losing the original reading or manufacturing an order from those totals.
function coinReplay(value: unknown, outcome: Outcome): string[] | undefined {
  if (outcome.method !== "coins" || !Array.isArray(value) || value.length !== 6) return;
  const rows: string[] = [];
  for (const [i, line] of outcome.lines.entries()) {
    const row = value[i];
    if (typeof row !== "string" || !/^[字背]{3}$/.test(row)) return;
    if (6 + [...row].filter(face => face === "字").length !== line) return;
    rows.push(row);
  }
  return rows;
}

function sanitize(value: unknown): Visit | undefined {
  if (!isRecord(value)) return;
  const { id, question, date, content, modelName, createdAt, isDemo, partial } = value;
  const outcome = parseOutcome(value.outcome);
  // Local tarot draws look up the drawn orientation's meaning, with no separate reply to store.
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
  const tosses = coinReplay(value.tosses, outcome);
  return {
    id,
    question,
    content,
    modelName,
    createdAt: new Date(createdAt).toISOString(),
    isDemo,
    outcome,
    ...(tosses ? { tosses } : {}),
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
    if (obsolete(entry)) continue;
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
    const raw = JSON.stringify([item, ...others].slice(0, LIMIT).map(row =>
      row.outcome.method === "tarot" ? row : { ...row, edition: EDITION },
    ));
    if (raw.length > MAX_STORAGE) return false;
    storage.setItem(KEY, raw);
    return true;
  } catch {
    return false;
  }
}
