import type { OracleReading } from "./reading-schema";
import type { DrawResult } from "./ritual/draw";

export const DEMO_QUESTION = "我这周开始一个新计划的吉凶";

/** Fixed draw for the demo so its text can reference concrete results. */
export const DEMO_DRAW: DrawResult = {
  lot: 24,
  coins: [7, 8, 9, 7, 8, 7],
  tarot: { index: 0, reversed: false },
  meihua: { upper: 5, lower: 7, moving: 3, hour: 6 },
};

/** Prewritten example; displaying it does not contact a model. */
export const DEMO_RESULT: OracleReading = {
  verdict: "小吉",
  title: "小步出门，尾巴先探路",
  summary: "这周适合迈出第一步，但不适合一口气搬走整座猫爬架。先做一个今天就能完成的小版本，让计划自己慢慢长大。",
  arts: [
    { key: "ziwei", headline: "天机星探头", text: "没有生辰，不排命盘，只借天机星的意象：脑子转得快是好事，但别同时追三只蝴蝶。挑一件事，给它留一段不被打扰的时间。" },
    { key: "qimen", headline: "开门在东", text: "借奇门「开门」之象：推开最容易推开的那扇门就好。列出计划里最小的一步，完成它，再看下一扇门在哪里。" },
    { key: "meihua", headline: "风山渐，慢慢来", text: "梅花起得「风山渐」，像树苗一年年长高。连续三天、每天十分钟，比一次熬夜更合这个卦的脾气。" },
    { key: "astro", headline: "太阳照着好奇心", text: "目标日期的太阳给好奇心加了一把火。把热情写进日历里，让它从「想想而已」变成「周三晚上八点」。" },
    { key: "tarot", headline: "愚者轻装出门", text: "正位愚者，背一只小包就上路。不用带齐所有装备，但要知道天黑前回家：给计划设一个小小的检查点。" },
  ],
  poem: ["檐角新芽探", "猫行步步轻", "莫嫌来路慢", "春到自然青"],
  advice: "今天就写下第一步，再给它二十分钟。做完记得伸个懒腰。",
  lucky: { color: "竹青", direction: "东方", hour: "辰时" },
};
