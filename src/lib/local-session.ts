import { isStoredDate } from "./client";
import { DEMO_VERSION, demoReadingFromDraw } from "./demo-reading";
import { beijingDate } from "./ritual/astro";
import type { DrawResult } from "./ritual/draw";
import type { Reading } from "./types";

export const SAVE_FAILURE_MESSAGE = "浏览器未能保存签匣，这张签文仍可在本页阅读。";
export const EMPTY_QUESTION_MESSAGE = "先写下想问什么。";
export const QUESTION_LIMIT = 1200;
export const DATE_LIMIT = 80;

export function historyNotice(saved: boolean): string {
  return saved ? "" : SAVE_FAILURE_MESSAGE;
}

export function normalizeQuestion(
  value: string,
): { ok: true; question: string } | { ok: false; error: string } {
  const question = value.trim();
  if (!question) return { ok: false, error: EMPTY_QUESTION_MESSAGE };
  if ([...question].length > QUESTION_LIMIT) {
    return { ok: false, error: `问题最多 ${QUESTION_LIMIT} 字。` };
  }
  return { ok: true, question };
}

export function normalizeDateInput(
  value: string,
): { ok: true; date?: string } | { ok: false; error: string } {
  const date = value.trim();
  if (!date) return { ok: true };
  if (!isStoredDate(date)) return { ok: false, error: "这个日期无法保存在本浏览器。" };
  return { ok: true, date };
}

export function normalizeModelDateInput(value: string): ReturnType<typeof normalizeDateInput> {
  const date = value.trim();
  if (!date) return { ok: true };
  const parsed = /^\d{4}-\d{2}-\d{2}$/.test(date) ? new Date(`${date}T00:00:00Z`) : null;
  if (!parsed || !Number.isFinite(parsed.getTime()) || parsed.toISOString().slice(0, 10) !== date) {
    return { ok: false, error: "连接模型时，请选择有效日期（YYYY-MM-DD），或留空使用今天。" };
  }
  return { ok: true, date };
}

/** Example slip for this draw. It does not call a model. */
export function localReading(input: {
  id: string;
  question: string;
  date?: string;
  draw: DrawResult;
  createdAt: string;
}): Reading {
  const target = input.date ?? beijingDate(new Date(input.createdAt));
  const result = demoReadingFromDraw(input.question, input.draw, target);
  return {
    id: input.id,
    question: input.question,
    ...(input.date ? { date: input.date } : {}),
    draw: input.draw,
    result,
    content: JSON.stringify(result),
    createdAt: input.createdAt,
    modelName: DEMO_VERSION,
    isDemo: true,
  };
}
