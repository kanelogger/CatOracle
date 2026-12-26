export const SAVE_FAILURE_MESSAGE = "浏览器未能保存签匣，这张签文仍可在本页阅读。";
export const EMPTY_QUESTION_MESSAGE = "先写下想问什么。";
export const QUESTION_LIMIT = 1200;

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

export function normalizeModelDateInput(
  value: string,
): { ok: true; date?: string } | { ok: false; error: string } {
  const date = value.trim();
  if (!date) return { ok: true };
  const parsed = /^\d{4}-\d{2}-\d{2}$/.test(date) ? new Date(`${date}T00:00:00Z`) : null;
  if (!parsed || !Number.isFinite(parsed.getTime()) || parsed.toISOString().slice(0, 10) !== date) {
    return { ok: false, error: "连接模型时，请选择有效日期（YYYY-MM-DD），或留空使用今天。" };
  }
  return { ok: true, date };
}
