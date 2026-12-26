export const SILENT_QUESTION = "心中默念";
export const DAILY_QUESTION = "我今天的运势怎么样？";

/** Match only a complete shortcut. A longer question can contain details
 * that change the answer, including a request to respect someone's wishes. */
export function quickQuestion(question: string) {
  const text = question.trim();
  if (text === SILENT_QUESTION) return "silent";
  const match = /^我?(今天|今日|那天)的?运势(?:怎么样|如何)?[？?。]?$/u.exec(text);
  if (match) return match[1] === "那天" ? "那天" : "今天";
}
