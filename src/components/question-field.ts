/** Long questions leave the display size once, and return only after they are short again.
 *  Counting code points, not the wrapped height, so a width change cannot flip the size.
 *  24 is two lines of the desktop display size (about 12 characters a line). 12 keeps the
 *  empty field, a 6–9 character question, and the 11-character chip on the display size.
 */
export const QUESTION_LONG_ENTER = 24;
export const QUESTION_LONG_EXIT = 12;
export const QUESTION_LONG_FONT_PX = 22;
export const QUESTION_LONG_LINE = 1.6;
export const QUESTION_LONG_LINES = 7;
export const QUESTION_LONG_MAX_PX = QUESTION_LONG_FONT_PX * QUESTION_LONG_LINE * QUESTION_LONG_LINES;

export function questionCodePoints(value: string): number {
  return [...value].length;
}

export function nextQuestionLengthMode(current: "short" | "long", value: string): "short" | "long" {
  const count = questionCodePoints(value);
  if (current === "short" && count > QUESTION_LONG_ENTER) return "long";
  if (current === "long" && count <= QUESTION_LONG_EXIT) return "short";
  return current;
}

export function applyQuestionField(element: HTMLTextAreaElement, composing: boolean) {
  const current = element.dataset.length === "long" ? "long" : "short";
  const next = composing ? current : nextQuestionLengthMode(current, element.value);
  if (next === "long") element.dataset.length = "long";
  else delete element.dataset.length;
  const atEnd = element.selectionStart === element.value.length && element.selectionEnd === element.value.length;
  const scroll = element.scrollTop;
  element.style.height = "auto";
  const full = element.scrollHeight;
  const height = next === "long" ? Math.min(full, QUESTION_LONG_MAX_PX) : full;
  element.style.height = `${height}px`;
  if (next === "long" && atEnd) element.scrollTop = element.scrollHeight;
  else element.scrollTop = scroll;
}
