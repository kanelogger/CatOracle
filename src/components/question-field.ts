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

function measuredLine(element: HTMLTextAreaElement, text: string): number {
  const canvas = document.createElement("canvas");
  const context = canvas.getContext("2d");
  const size = parseFloat(getComputedStyle(element).fontSize) || 16;
  if (!context) return [...text].length * size;
  context.font = getComputedStyle(element).font;
  const widest = Math.max(...text.split("\n").map((line) => context.measureText(line || " ").width));
  return widest + size * 0.35;
}

export function applyQuestionField(element: HTMLTextAreaElement, composing: boolean) {
  const current = element.dataset.length === "long" ? "long" : "short";
  const next = composing ? current : nextQuestionLengthMode(current, element.value);
  if (next === "long") element.dataset.length = "long";
  else delete element.dataset.length;
  const limit = element.parentElement?.clientWidth || element.clientWidth || 320;
  if (next === "long") element.style.width = "100%";
  else {
    const sample = element.value.length > 0 ? element.value : (element.placeholder || "例如：我明天的面试");
    element.style.width = `${Math.min(limit, Math.ceil(measuredLine(element, sample)))}px`;
  }
  const atEnd = element.selectionStart === element.value.length && element.selectionEnd === element.value.length;
  const scroll = element.scrollTop;
  element.style.height = "auto";
  const full = element.scrollHeight;
  const height = next === "long" ? Math.min(full, QUESTION_LONG_MAX_PX) : full;
  element.style.height = `${height}px`;
  if (next === "long" && atEnd) element.scrollTop = element.scrollHeight;
  else element.scrollTop = scroll;
}
