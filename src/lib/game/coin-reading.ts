import { fullName, readCoins, TRIGRAMS, type CoinLine, type Hexagram } from "../ritual/iching";
import { changes } from "./changes";
import { notes } from "./coin-notes";

export function bits(hex: Hexagram) {
  return [...TRIGRAMS[hex.lower].lines, ...TRIGRAMS[hex.upper].lines];
}

export function lineName(hex: Hexagram, index: number) {
  const value = bits(hex)[index] ? "九" : "六";
  return index === 0 ? "初" + value : index === 5 ? "上" + value : value + "一二三四五六"[index];
}

export function lineText(hex: Hexagram, index: number) {
  const entry = notes[hex.number];
  return {
    name: lineName(hex, index),
    original: changes[hex.number - 1][2][index],
    plain: entry.lines[index],
    cue: entry.cues[index],
  };
}

export function specialText(hex: Hexagram) {
  const extra = notes[hex.number].allChanging;
  if (!extra) return;
  const [name, plain, cue] = extra;
  return { name, plain, cue, original: changes[hex.number - 1][2][6] };
}

type Topic = "change" | "work" | "love" | "money" | "general";

function topicOf(question: string): Topic {
  if (/跳槽|换.{0,4}(工作|公司|岗位|行业|单位)|转行|转岗|辞职|离职|找下家/u.test(question)) return "change";
  if (/感情|对象|复合|分手|喜欢我|爱情|姻缘|恋爱|约会|追求|婚姻|结婚|前任|表白|暧昧|他爱我|她爱我|桃花/u.test(question)) return "love";
  if (/工作|岗位|事业|加薪|涨薪|面试|求职|上班|老板|同事|升职|晋升|录用|简历|职场|offer|创业/iu.test(question)) return "work";
  if (/财运|存款|存钱|花钱|挣钱|赚钱|理财|资金|收入|投资|欠款|借钱|还钱|开销|预算|生意/u.test(question)) return "money";
  return "general";
}

// The trigrams supply a concrete angle for the recurring questions in 玄机's room.
// These are game readings, separate from the text of the hexagrams.
const career = {
  乾: ["这次适合主动争取。", "挑你自己拿过主意、也担过结果的那次。", "先讲你能确定的结论，再补理由。", "能让你真正做主的那份更合适。", "把多担的责任和你想要的数一起说清。", "有把握就把主张摆出来，也把你愿意承担的后果说清。"],
  坤: ["先看看谁愿意接应你。", "讲一次你把散在几个人手里的活接起来的经历。", "先听完，再用自己的话确认一遍对方想问什么。", "多看看哪边有人带、有人接应。", "你经常默默补上的那些事，这回值得摆上桌。", "听听对方最担心哪一步出错。"],
  震: ["消息来得突然，先稳住。", "讲一次临时出了状况，你怎么把场面稳住。", "第一下没接住，停两秒说句“让我想一个例子”就好。", "突然催你答应的那份，先问清为什么这么急。", "趁新成绩刚出来，约一次正经面谈。", "第一句话先别顶回去，问问是什么让他突然改了主意。"],
  巽: ["一次没谈拢，还有慢慢商量的余地。", "讲你怎样让原本不赞成的人愿意试一次。", "从最熟悉的小细节讲起，思路会一点点回来。", "打听一下两边平时怎么沟通，尤其是谁肯听不同意见。", "第一次谈先弄清标准，再约一个能给答复的日子。", "换个对方熟悉的例子，私下再聊一次。"],
  坎: ["还有一道难关，别急着交底。", "选最棘手的那次，讲清你怎么发现风险、留下后路。", "真遇到没做过的题，就讲你会先查清什么。", "把两份约定里没写清的地方逐一问完，再选。", "先弄清薪酬里有多少是固定的，哪些要看条件。", "把最坏的结果摊开看，或许你们防的是同一个坑。"],
  离: ["你的优势得让人亲眼看见。", "带一件能看见前后差别的作品，说清你改了哪里。", "脑子一空，就从一个记得最清楚的画面讲起。", "哪边更能看见你的贡献，哪边更值得考虑。", "拿出一项前后能对比的成果，比笼统说辛苦更有用。", "把两个方案摆在一起，让差别一眼就看得出来。"],
  艮: ["到了该停下来想清楚的地方。", "讲一次你及时叫停、帮团队避免损失的经历。", "说到一半卡住，先收住前一句，别用长话填空。", "先划掉碰了你底线的那份，尤其看休息时间和职责。", "先定好你能接受的底线，不用当场答应反提议。", "争到同一句话反复说，就约个时间再谈。"],
  兑: ["突破口在一次坦白的交谈里。", "讲一次你靠几句话化解分歧、把事情谈成的经历。", "坦白说没听明白哪一点，面试也可以是来回的对话。", "聊得来很重要，口头答应的条件也要能写进合同。", "气氛好的时候直接说期待，别用玩笑把真话带过去。", "先找出两边都同意的一句，再接着往下聊。"],
} as const;

function careerAngle(question: string, hex: Hexagram) {
  const cues = career[hex.upper];
  if (/加薪|涨薪|谈薪/u.test(question)) return cues[4];
  if (/两份|二选一|选哪/u.test(question)) return cues[3];
  if (/同事|意见|分歧/u.test(question)) return cues[5];
  if (/面试|应聘/u.test(question)) {
    if (/卡壳|答不上|空白/u.test(question)) return cues[2];
    if (/哪段|经历|例子/u.test(question)) return cues[1];
    if (/会顺利|顺不顺|顺利吗/u.test(question)) return cues[0] + cues[1];
  }
}

function takeaway(hex: Hexagram, topic: Topic) {
  const entry = notes[hex.number];
  switch (topic) {
    case "change": return entry.jobChange;
    case "work": return entry.topics[1];
    case "love": return entry.topics[0];
    case "money": return entry.topics[2];
    case "general": return changes[hex.number - 1][1];
  }
}

export function coinReading(lines: CoinLine[], question: string) {
  const cast = readCoins(lines);
  const { primary, changing, resulting } = cast;
  const topic = topicOf(question);
  const moving = changing.map(n => lineText(primary, n - 1));
  const extra = moving.length === 6 ? specialText(primary) : undefined;
  const angle = topic === "work" ? careerAngle(question, primary) : undefined;
  const start = angle ?? takeaway(primary, topic);
  const end = resulting && takeaway(resulting, topic);
  const jobTurn = topic === "change" ? notes[primary.number].jobTurns?.[changing.join()] : undefined;
  // Long casts keep the gloss and cue beside each verse instead of combining six pieces of advice.
  const many = moving.length > 2 && !extra;
  const turn = !resulting ? "" : extra?.cue ?? jobTurn ?? (many
    ? start
    : moving.map(row => row.cue).join(""));
  const context = topic !== "general" && !jobTurn && !many && !extra && resulting
    ? (angle ?? end)
    : undefined;
  return { ...cast, moving, extra, start, turn, end, many, context };
}

function reference(hex: Hexagram) {
  const [original, overview] = changes[hex.number - 1];
  const { gloss, image, topics } = notes[hex.number];
  return [
    `第${hex.number}卦，${fullName(hex)}。卦辞：${original}白话：${gloss}`,
    `大象：${image[0]}${image[1]}`,
    `总说：${overview}`,
    `感情：${topics[0]} 工作：${topics[1]} 财运：${topics[2]}`,
  ].join("\n");
}

/** Rebuild the reading from validated point totals. Coin order stays on the device. */
export function coinEvidence(lines: CoinLine[], question: string) {
  const { primary, resulting, moving, extra, start, end, turn } = coinReading(lines, question);
  const state = resulting ? `${moving.length}个变爻，之卦${fullName(resulting)}` : "六爻皆静";
  const parts = [
    `六次投钱，自下而上 ${lines.join("、")}。本卦${fullName(primary)}，${state}。`,
    reference(primary),
    `本卦提示：${start}`,
  ];
  if (resulting) {
    parts.push("本卦实际变爻（自下而上）：");
    for (const row of moving) parts.push(`${row.name}：${row.original}白话：${row.plain}提示：${row.cue}`);
    if (extra) parts.push(`六爻全动，另看${extra.name}：${extra.original}${extra.plain}`);
    if (turn && turn !== start && turn !== moving.map(row => row.cue).join("")) parts.push("转折：" + turn);
    parts.push("之卦：" + reference(resulting), "之卦提示：" + end);
  }
  return parts.join("\n");
}
