import { streamOracle } from "./client";
import { parseFinalReading } from "./reading-schema";
import { beijingDate } from "./ritual/astro";
import type { ModelConfig, Reading } from "./types";

export async function modelReading({
  reading, config, signal, onUpdate,
}: {
  reading: Reading;
  config: ModelConfig;
  signal: AbortSignal;
  onUpdate: (reading: Reading) => void;
}): Promise<{ reading: Reading | null; error: string }> {
  let content = "";
  // Reconstruct the record so neither a credential nor a demo label can enter history.
  const item: Reading = {
    id: reading.id,
    question: reading.question,
    date: reading.date,
    draw: reading.draw,
    createdAt: reading.createdAt,
    modelName: config.name,
    content: "",
  };
  try {
    if (!item.draw) throw new Error("作法结果有误，请重新起卦。");
    const completion = await streamOracle({
      question: item.question,
      date: item.date ?? beijingDate(new Date(item.createdAt)),
      draw: item.draw,
      config,
      signal,
      onDelta(chunk) {
        content += chunk;
        onUpdate({ ...item, content });
      },
    });
    const result = parseFinalReading(content);
    return {
      reading: {
        ...item, content,
        ...(result ? { result } : {}),
        ...(completion.finishReason === "length" ? { interrupted: true } : {}),
      },
      error: completion.finishReason === "length"
        ? "签文达到了模型的输出上限，可能不完整。"
        : result ? "" : "模型没有按签文格式回答，已保留原文。可以换个模型再试。",
    };
  } catch (cause) {
    const result = content ? parseFinalReading(content) : null;
    return {
      reading: content
        ? { ...item, content, interrupted: true, ...(result ? { result } : {}) }
        : null,
      error: signal.aborted
        ? `已停笔。${content ? "收到的部分已保留。" : "可以修改问题后再问。"}`
        : cause instanceof Error ? cause.message : "模型暂时没有回应，请稍后再试。",
    };
  }
}
