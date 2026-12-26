import type { Method } from "@/lib/game";
import { HOST_NAMES } from "@/lib/game/identity";
import { DAILY_QUESTION } from "@/lib/game/silent";

export const order = ["lot", "coins", "tarot"] as const;

// Only change the cats' own lines. A player's words always stay verbatim.
export function forChosenDay(text: string) {
  return text
    .replace("我明天的面试", "那天的面试")
    .replace("最近上班", "那阵子上班")
    .replace("最近", "那段时间")
    .replace("今天", "那天")
    .replace("今晚", "那晚")
    .replace("现在", "那时")
    .replace("今年", "那一年")
    .replace("这周", "那一周")
    .replace("周末", "那个周末");
}
export function portraitSrc(kind: Method | "hall") {
  return "/art/pavilion/" + (kind === "lot" ? "lot-rest" : kind) + ".webp";
}
export const hosts = {
  lot: {
    name: HOST_NAMES.lot,
    art: "摇签",
    subject: "日常与选择",
    accent: "#ffb16c",
    intro: `我是${HOST_NAMES.lot}。拿不定主意？摇一签，看看今天的风往哪儿吹。`,
    invite: "来摇一签，测测今日运势吧！",
    writing: "来，说说看！我替你扶着签筒。",
    examples: [DAILY_QUESTION, "我家猫今天会不会拆家？", "这趟旅行会顺利吗？"],
    pets: [
      {
        reply: "对对，就是耳朵后面！你家那位也肯让你摸这么久吗？",
        examples: ["我家猫到底喜不喜欢我？", "我家猫为啥总躲着我？"],
      },
      {
        reply: "嘘，听见动静没？我猜有只猫正忙着开运动会呢。",
        examples: ["我家猫今晚又要跑酷吗？", "我家猫会打翻花瓶吗？"],
      },
      {
        reply: "再摸两下，我就跟你走。说好啦，路上得有包子！",
        examples: ["周末适合出门逛逛吗？", "第一次独自旅行顺利吗？"],
      },
    ],
    begin: "拿起签筒",
  },
  coins: {
    name: HOST_NAMES.coins,
    art: "六爻",
    subject: "事业与变化",
    accent: "#a1d7c4",
    intro: `在下${HOST_NAMES.coins}。若想知道事情会怎样发展，就用这三枚铜钱起一卦。`,
    invite: "去或留？掷三枚铜钱，起一卦。",
    writing: "铜钱备好了。在下听你慢慢讲。",
    examples: ["最近适合换工作吗？", "我明天的面试会顺利吗？", "两份录用通知，该选哪份？"],
    pets: [
      {
        reply: "咳，刚才响的是铜钱。在下可没打呼噜。想问前程？",
        examples: ["现在是跳槽的好时机吗？", "今年适合转行试试吗？"],
      },
      {
        reply: "摸得好，在下准你先问。面试时，你最怕被问什么？",
        examples: ["面试突然卡壳怎么办？", "面试时该讲哪段经历？"],
      },
      {
        reply: "这双耳朵也能听心事。最近上班，哪句话最难开口？",
        examples: ["怎么开口跟老板谈加薪？", "跟同事意见不同怎么办？"],
      },
    ],
    begin: "掷钱起卦",
  },
  tarot: {
    name: HOST_NAMES.tarot,
    art: "塔罗",
    subject: "感情与心事",
    accent: "#dec2ff",
    intro: `我叫${HOST_NAMES.tarot}。心里藏着谁？让塔罗牌听听你的故事。`,
    invite: "心里有个名字？陪我抽张牌吧。",
    writing: "慢慢写吧，月亮还没睡呢。",
    examples: ["今晚要主动联系对方吗？", "这周我的桃花运如何？", "对方也在悄悄喜欢我吗？"],
    pets: [
      {
        reply: "帽子歪啦。刚才那句话，想接着聊，还是想重说一次？",
        examples: ["聊天冷场了，怎么接话？", "说错了话，怎么道歉？"],
      },
      {
        reply: "我喜欢蹭蹭你，也喜欢独自看月亮。你呢？",
        examples: ["想独处一会儿，怎么开口？", "我今天该向她表白吗？"],
      },
      {
        reply: "这份温柔我收下了。想不想看看，桃花会在哪儿开？",
        examples: ["去哪里容易遇见喜欢的人？", "周末的相亲会顺利吗？"],
      },
    ],
    begin: "展开塔罗牌",
  },
} satisfies Record<
  Method,
  {
    name: string;
    art: string;
    subject: string;
    accent: string;
    intro: string;
    invite: string;
    writing: string;
    examples: string[];
    pets: { reply: string; examples: string[] }[];
    begin: string;
  }
>;
export type Phase = "gate" | "hall" | "ask" | "ritual" | "answer";
