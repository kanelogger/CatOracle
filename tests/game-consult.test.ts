import { afterEach, describe, expect, it, vi } from "vitest";
import { DEFAULT_CONFIG } from "../src/lib/client";
import {
  explain, readVisits, saveVisit, streamVisit, tarotMeaning, type Outcome, type Visit,
} from "../src/lib/game";
import { handleConsult } from "../src/lib/game/consult";
import { DAILY_QUESTION, SILENT_QUESTION } from "../src/lib/game/silent";
import { catBond, catScene, interviewScene, jobScene } from "../src/lib/game/associations";
import { forChosenDay, hosts } from "../src/components/game/hosts";
import { fullName, HEXAGRAMS, TRIGRAMS } from "../src/lib/ritual/iching";
import { lotByNumber, LOT_COUNT } from "../src/lib/ritual/lots";
import { TAROT } from "../src/lib/ritual/tarot";

const question = "今晚，要不要给他发消息？";
const moon: Outcome = { method: "tarot", index: 18, reversed: false };
const rain: Outcome = { method: "coins", lines: [6, 9, 6, 9, 6, 9] };
const config = { ...DEFAULT_CONFIG, apiKey: "test-fake-private-value", rememberKey: true };
const visit: Visit = {
  question, id: "case", createdAt: "2026-01-02T03:04:05.000Z",
  outcome: moon, content: "已保存。", modelName: "本地", isDemo: true,
};

function request(input: object, headers?: HeadersInit, signal?: AbortSignal) {
  return new Request("https://example.test/api/consult", {
    method: "POST", headers: { "Content-Type": "application/json", ...headers },
    body: JSON.stringify({ question, config, outcome: moon, ...input }), signal,
  });
}

function completion(parts: string[], end = "stop") {
  let data = parts.map((content) =>
    `data: ${JSON.stringify({ choices: [{ delta: { content, reasoning_content: "hidden reasoning" } }] })}\r\n\r\n`
  ).join("");
  if (end) data += `data: ${JSON.stringify({ choices: [{ finish_reason: end }] })}\n\ndata: [DONE]\n\n`;
  return new Response(data, { headers: { "Content-Type": "text/event-stream" } });
}

function bridge(upstream: typeof fetch) {
  return vi.fn<typeof fetch>(async (url, init) => {
    const req = new Request(new URL(String(url), "https://example.test"), init);
    return handleConsult(req, upstream);
  });
}

afterEach(() => vi.unstubAllGlobals());

describe("one-cat local answers", () => {
  it("leaves an unspoken question private and reflects on the actual draw", () => {
    const examples: [Outcome, RegExp, RegExp][] = [
      [{ method: "lot", number: 1 }, /第 1 签.*星河垂玉露/, /爪子|爪/],
      [rain, /火水未济.*变成「水火既济」/, /钱|在下/],
      [{ ...moon, reversed: true }, /「月亮」逆位.*月影/, /画里|自己/],
    ];
    for (const [outcome, result, voice] of examples) {
      const answer = explain("  " + SILENT_QUESTION + " ", outcome);
      expect(answer).not.toMatch(/心中默念|读心|我猜你|你想问的是|再读一遍|说出来|你已经能分清/);
      const [clue, reflection, action] = answer.split("\n\n");
      expect(clue).toMatch(result);
      expect(reflection).toMatch(voice);
      expect(reflection).toContain("？");
      expect(action.length).toBeGreaterThan(10);
    }
  });

  it("keeps daily play tied to the selected day and distinct from a specific question", () => {
    const lot: Outcome = { method: "lot", number: 1 };
    for (const outcome of [lot, rain, moon]) {
      const today = explain(DAILY_QUESTION, outcome);
      const another = explain("我那天的运势怎么样？", outcome);
      expect(today.split("\n\n")).toHaveLength(3);
      expect(today).toContain("今天");
      expect(another).toContain("那天");
      expect(another).not.toContain("今天");
      expect(another).not.toMatch(/再读一遍|一定会|将会|注定|百分之/);
      expect(explain("今日运势如何?", outcome)).toEqual(today);
      expect(today).not.toEqual(explain(SILENT_QUESTION, outcome));
    }
    expect(explain(DAILY_QUESTION, lot).split("\n\n")[1]).toContain("拨云的猫");
    expect(explain(DAILY_QUESTION, lot)).toContain("猫耳朵");
    expect(explain(DAILY_QUESTION + "她叫我不要联系她了，还能主动联系吗？", moon)).toContain("不要再联系");
    expect(explain("心中默念的那句话，该发消息告诉他吗？", moon)).not.toEqual(explain(SILENT_QUESTION, moon));
  });

  it("gives every slip a distinct observation and preserves the day across grades", () => {
    const observations = new Set<string>();
    for (let number = 1; number <= LOT_COUNT; number++) {
      const draw = { method: "lot", number } as const;
      const [verse, observation] = explain("我那天的运势怎么样？", draw).split("\n\n");
      expect(verse).toContain(lotByNumber(number)!.poem[0]);
      expect(observation).toContain("那天");
      expect(observation).not.toMatch(/今天|今晚|今夜|明天|undefined/);
      observations.add(observation);
      expect(explain(SILENT_QUESTION, draw).match(/？/gu)).toHaveLength(1);
    }
    expect(observations.size).toBe(LOT_COUNT);
  });

  it("anchors every card to its artwork with different upright and reversed readings", () => {
    const meanings = new Set<string>();
    for (const card of TAROT) {
      for (const reversed of [false, true]) {
        const meaning = tarotMeaning(card.index, reversed);
        meanings.add(meaning);
        const answer = explain(question, { ...moon, index: card.index, reversed });
        expect(answer).toContain(meaning);
        expect(answer).toContain(card.name);
        expect(answer).toContain(reversed ? "逆位" : "正位");
        expect(answer.split("\n\n")).toHaveLength(3);
      }
    }
    expect(meanings.size).toBe(44);
  });

  it("keeps the Moon reading and the next step connected to the question", () => {
    expect(explain(question, moon)).toContain("想聊，就发。想试探，先等等。");
    expect(explain(question, { ...moon, reversed: true })).toContain("你最想说的下一句是什么");
    expect(explain("我明天的面试", moon)).toContain("面试");
    expect(explain("这周我的桃花运", rain)).toContain("桃花");
    expect(explain("我家猫今天会不会拆家", rain)).toContain("花瓶");
    expect(explain("最近适合换工作吗？", rain)).toContain("工作");
    expect(explain("这趟旅行会顺利吗？", rain)).toContain("一路顺利");
  });

  it("lets the player name their own mood under the reversed Sun", () => {
    const [image, message] = explain(question, { ...moon, index: 19, reversed: true }).split("\n\n");
    expect(image).toMatch(/太阳.*逆位.*别勉强装开心/);
    expect(message).toContain("此刻的心情");
    expect(message).not.toContain("开心事");
  });

  it("relates the umbrella to both a cat's windowsill and a trip, without confusing the two", () => {
    const umbrella = { method: "lot", number: 92 } as const;
    const [verse, story, advice] = explain("我出门以后，家里的猫会不会拆家？", umbrella).split("\n\n");
    expect(verse).toContain("出门多一备");
    expect(story).toMatch(/伞.*花瓶.*窗台/);
    expect(advice).toContain("看鸟");
    const travel = explain("这趟旅行会顺利吗？", umbrella).split("\n\n")[1];
    expect(travel).toMatch(/伞.*景点/);
    expect(travel).not.toContain("花瓶");
  });

  it("answers both cat affection prompts using each of the 100 actual poems", () => {
    const [affection, hiding] = hosts.lot.pets[0].examples;
    for (let number = 1; number <= LOT_COUNT; number++) {
      const { poem } = lotByNumber(number)!;
      const pair = catBond(poem[0]);
      expect(pair).toBeDefined();
      const [verse, trust, action] = explain(affection, { method: "lot", number }).split("\n\n");
      const [, distance, space] = explain(hiding, { method: "lot", number }).split("\n\n");
      expect(verse).toContain(poem[0]);
      expect(verse).toContain(poem[3]);
      expect([trust, distance]).toEqual(pair);
      expect(trust).not.toBe(distance);
      expect(action).toMatch(/自己朝你走来|闻一闻|挑了哪里休息/);
      expect(space).toMatch(/躲|留条|藏身/);
    }
    const catchOfTheDay = { method: "lot", number: 48 } as const;
    expect(explain(affection, catchOfTheDay)).toMatch(/收了网.*吃完鱼.*挨着你坐/);
    expect(explain(hiding, catchOfTheDay)).toMatch(/鱼一见网.*伸手就躲/);
  });

  it("asks about a change in the cat's habits without inventing where it slept", () => {
    const [poem, observation] = explain("我家猫到底喜不喜欢我？", { method: "lot", number: 26 }).split("\n\n");
    expect(poem).toContain("金桂飘香早");
    expect(observation).toMatch(/慢慢长出来.*刚认识时.*更近.*吗？/);
    expect(observation).not.toMatch(/睡在门边|把小窝/);
  });

  it("keeps the guidance for each of the 18 petting shortcuts on topic", () => {
    const examples: [keyof typeof hosts, Outcome, RegExp[]][] = [
      ["lot", { method: "lot", number: 48 }, [/挨着你坐/, /躲|藏身/, /跑酷/, /花瓶/, /周末/, /独自旅行/]],
      ["coins", rain, [/工作/, /转行/, /卡壳/, /经历/, /加薪/, /同事/]],
      ["tarot", moon, [/冷场/, /道歉/, /独处/, /表白/, /活动|书店|聚会|聚餐|朋友/, /相亲/]],
    ];
    for (const [host, outcome, expected] of examples) {
      const prompts = hosts[host].pets.flatMap(pet => pet.examples);
      expect(prompts).toHaveLength(expected.length);
      prompts.forEach((prompt, index) => {
        const parts = explain(prompt, outcome).split("\n\n");
        expect(parts).toHaveLength(3);
        expect(parts.slice(1).join("")).toMatch(expected[index]);
        expect(parts[1]).not.toContain("再读一遍「");
      });
    }
    expect(explain("怎么开口跟老板谈加薪？", rain)).toContain("薪资调整");
    expect(explain("跟同事意见不同怎么办？", rain)).toContain("同一个标准");
    expect(explain("面试时跟同事意见不同的例子怎么讲？", rain)).not.toContain("同一个标准");
  });

  it("keeps the former contact and affection shortcuts available as free questions", () => {
    for (const [prompt, cue] of [
      ["今晚要主动联系她吗？", /发送/],
      ["现在给他发消息合适吗？", /发送/],
      ["他也在悄悄喜欢我吗？", /喜欢/],
    ] as const) {
      const parts = explain(prompt, moon).split("\n\n");
      expect(parts).toHaveLength(3);
      expect(parts.slice(1).join("")).toMatch(cue);
      expect(parts[1]).not.toContain("再读一遍「");
    }
  });

  it("keeps an idle cat, a moving string and household company in different contexts", () => {
    const quiet = { method: "lot", number: 52 } as const;
    for (const prompt of ["我家猫今天会不会拆家？", "我出门后，小猫会不会在家跑酷？"]) {
      const [verse, scene, advice] = explain(prompt, quiet).split("\n\n");
      expect(verse).toContain("心闲身自健");
      expect(scene).toMatch(/清闲.*睡饱.*跑道/);
      expect(advice).toContain("睡醒");
      expect(scene).not.toContain("光斑");
    }
    const string = Array.from({ length: LOT_COUNT }, (_, i) => lotByNumber(i + 1)!)
      .find(lot => lot.poem[0] === "猫追线团跑")!;
    const sections = explain("家里猫咪总是捣乱", { method: "lot", number: string.number }).split("\n\n");
    expect(sections[1]).toContain("窗帘绳");
    expect(sections[2]).toContain("绳子");
    expect(explain("我家猫喜欢我吗？", quiet)).toContain("自己朝你走来");
    expect(explain("我出门后，小狗会不会拆家？", quiet)).toContain("小窝");
  });

  it("uses the well's recurring supply for career questions, including when it is the changed hexagram", () => {
    // Xun below, Kan above. The second cast starts at Gou and changes to Jing.
    const steady = { method: "coins", lines: [8, 7, 7, 8, 7, 8] } satisfies Outcome;
    const changing = { method: "coins", lines: [8, 7, 7, 9, 7, 9] } satisfies Outcome;
    for (const cast of [steady, changing]) {
      const [clue, story, action] = explain("最近适合换一份工作吗？", cast).split("\n\n");
      expect(clue).toContain("水风井");
      expect(story).toMatch(/井.*本领.*同事/);
      expect(action).toMatch(/经历.*新岗位/);
      expect(story).not.toContain("对岸");
    }
    expect(explain("明天的面试怎么样？", steady).split("\n\n")[1]).toMatch(/井.*面试.*工具/);
    const sameUpper = { method: "coins", lines: [8, 7, 8, 8, 7, 8] } satisfies Outcome;
    expect(explain("我要转职吗？", sameUpper).split("\n\n")[1]).not.toEqual(explain("我要转职吗？", steady).split("\n\n")[1]);
  });

  it("routes the default pet and career questions through complete, paired scenes", () => {
    for (let n = 1; n <= LOT_COUNT; n++) {
      const pair = catScene(lotByNumber(n)!.poem[0]);
      expect(pair).toBeDefined();
      expect(explain("我家猫今天会不会拆家？", { method: "lot", number: n }).split("\n\n").slice(1)).toEqual(pair);
    }
    for (const hex of HEXAGRAMS) {
      const lines = [...TRIGRAMS[hex.lower].lines, ...TRIGRAMS[hex.upper].lines].map(n => n ? 7 : 8);
      const pair = jobScene(lines);
      expect(pair).toBeDefined();
      expect(explain("最近适合换工作吗？", { method: "coins", lines }).split("\n\n").slice(1)).toEqual(pair);
    }
  });

  it("reads 家人 as teamwork when the player asks about an interview", () => {
    const family = HEXAGRAMS.find(hex => hex.name === "家人")!;
    const lines = [...TRIGRAMS[family.lower].lines, ...TRIGRAMS[family.upper].lines].map(n => n ? 7 : 8);
    const text = explain("明天面试要注意什么？", { method: "coins", lines });
    expect(text).toMatch(/面试.*团队.*负责哪一步.*最后做成了什么/);
    expect(text).not.toContain("家里的小事");
  });

  it("pairs each interview scene with a rehearsal for the same skill, including after a change", () => {
    const cues: Record<string, [RegExp, RegExp]> = {
      乾: [/主动做成/, /主动揽下.*变化/],
      坤: [/放心/, /接手.*进度.*办妥/],
      坎: [/卡住/, /没走通.*换了什么/],
      离: [/漏洞/, /核对.*发现/],
      震: [/听清题意/, /复述题意.*确认.*？.*再答/],
      巽: [/追问/, /追问自己.*为什么.*细节/],
      艮: [/不熟/, /能确定.*验证/],
      兑: [/轮到你提问/, /反问.*「能讲讲团队.*？」/],
      需: [/云.*经历/, /岗位要求.*各配.*经历/],
      讼: [/争论/, /两种意见.*商量.*结果/],
      谦: [/自己的贡献/, /我们做成.*我负责/],
      井: [/工具或办法/, /前后对比.*同事.*省掉/],
      家人: [/团队经历/, /交接.*分工.*成果/],
    };
    const prompt = hosts.coins.examples[1];
    for (const hex of HEXAGRAMS) {
      const bits = [...TRIGRAMS[hex.lower].lines, ...TRIGRAMS[hex.upper].lines];
      const lines = bits.map(bit => bit ? 7 : 8);
      const pair = interviewScene(lines);
      const [scene, action] = cues[hex.name] ?? cues[hex.upper];
      expect(pair[0]).toMatch(scene);
      expect(pair[1]).toMatch(action);
      expect(explain(prompt, { method: "coins", lines }).split("\n\n").slice(1)).toEqual(pair);

      // Move only the top line, forcing a different original upper trigram.
      // This includes all eight routes from 乾 above to 兑 above.
      const changing = bits.map((bit, i) => i === 5 ? (bit ? 6 : 9) : (bit ? 7 : 8));
      const [clue, ...practice] = explain(forChosenDay(prompt), { method: "coins", lines: changing }).split("\n\n");
      expect(clue).toContain(`上爻动，变成「${fullName(hex)}」`);
      expect(practice).toEqual(pair);
    }
  });

  it("keeps the offer comparison separate from interview practice and the pet salary prompt", () => {
    const prompt = hosts.coins.examples[2];
    expect(prompt).toBe("两份录用通知，该选哪份？");
    expect(hosts.coins.pets[2].examples).toContain("怎么开口跟老板谈加薪？");
    for (const hex of HEXAGRAMS) {
      const lines = [...TRIGRAMS[hex.lower].lines, ...TRIGRAMS[hex.upper].lines].map(bit => bit ? 7 : 8);
      const [, comparison, action] = explain(prompt, { method: "coins", lines }).split("\n\n");
      expect(comparison).toContain("两份录用条件");
      expect(action).toMatch(/薪资.*每周.*通勤时间/);
      expect(action).not.toMatch(/面试|起薪还有调整空间|薪资调整/);
    }
  });

  it("connects the changing and static hexagrams to different work decisions", () => {
    const change = { method: "coins", lines: [8, 6, 8, 6, 7, 7] } satisfies Outcome;
    const [clue, story, advice] = explain("拿到 offer 了，适合换工作吗？", change).split("\n\n");
    expect(clue).toMatch(/风地观.*天水讼/);
    expect(story).toMatch(/从「观」到「讼」.*换工作.*意见不同/);
    expect(advice).toContain("新团队");
    const need = { method: "coins", lines: [7, 7, 7, 8, 7, 8] } satisfies Outcome;
    expect(explain("我明天的面试会顺利吗？", need).split("\n\n")[1]).toMatch(/面试.*云.*经历|面试.*经历.*云/);
    expect(explain("适合换工作吗？", need).split("\n\n")[1]).toMatch(/云.*换工作.*邀请/);
    expect(explain("明天面试", change).split("\n\n")[1]).toMatch(/面试.*争论/);
  });

  it("treats disagreement as a possibility, not the player's reason for changing jobs", () => {
    const prompt = "现在是跳槽的好时机吗？";
    const [image, story, action] = explain(prompt, { method: "coins", lines: [6, 7, 8, 7, 8, 7] }).split("\n\n");
    expect(image).toMatch(/火水未济.*初爻动.*火泽睽/);
    expect(story).toMatch(/如果.*意见不合.*分歧/);
    expect(action).toMatch(/新团队.*意见不一样.*怎么定/);
    const dispute = explain(prompt, { method: "coins", lines: [8, 7, 8, 7, 7, 7] }).split("\n\n");
    expect(dispute[0]).toContain("天水讼");
    expect(dispute[1]).toEqual(story);
    const [view, observation] = explain(prompt, { method: "coins", lines: [8, 6, 8, 6, 7, 7] }).split("\n\n");
    expect(view).toMatch(/风地观.*天水讼/);
    expect(observation).toContain("从「观」到「讼」");
  });

  it("does not invent recurring trouble, overtime or a scheduled start date in career advice", () => {
    const prompt = "现在是跳槽的好时机吗？";
    for (const hex of HEXAGRAMS) {
      const lines = [...TRIGRAMS[hex.lower].lines, ...TRIGRAMS[hex.upper].lines].map(n => n ? 7 : 8);
      const advice = explain(prompt, { method: "coins", lines }).split("\n\n").slice(1).join("");
      expect(advice).not.toMatch(/让你想换工作的那处分歧|吃过好几次苦头|上周最后一次临时加班/);
      if (hex.name === "革") expect(advice).toMatch(/如果.*换个做法/);
      if (hex.name === "既济") expect(advice).toMatch(/如果.*入职日期.*交接/);
    }
  });

  it("interprets the image of the drawn card without reusing the same text for every conversation", () => {
    const stories = new Set<string>();
    for (const card of TAROT) {
      const drawn = { ...moon, index: card.index };
      const parts = explain(question, drawn).split("\n\n");
      stories.add(parts[1]);
      expect(explain("我们之间的感情怎么样？", drawn).split("\n\n")[1]).not.toBe(parts[1]);
      expect(explain("这周我的桃花运如何？", drawn).split("\n\n")[1]).toContain("桃花");
    }
    expect(stories.size).toBe(22);
    const balance = { ...moon, index: 14 };
    expect(explain(question, balance).split("\n\n")[1]).toMatch(/杯子.*消息/);
    expect(explain(question, balance).split("\n\n")[2]).toContain("问候");
    expect(explain(question, { ...balance, reversed: true }).split("\n\n")[2]).toContain("别续杯");
    expect(explain("他喜欢我吗？", { ...moon, index: 6 }).split("\n\n")[1]).toContain("爪子");
  });

  it("makes the last step specific to the drawn card, even when two cards favour reaching out", () => {
    for (const reversed of [false, true]) {
      const actions = TAROT.map(({ index }) =>
        explain(question, { method: "tarot", index, reversed }).split("\n\n")[2]);
      expect(new Set(actions).size).toBe(TAROT.length);
    }
    const hermit = { ...moon, index: 9, reversed: true };
    const lovers = { ...moon, index: 6 };
    expect(explain("今晚要主动联系她吗？", hermit).split("\n\n")[2]).toMatch(/方便聊几分钟.*等对方说方便/);
    expect(explain(question, lovers).split("\n\n")[2]).toMatch(/邀请.*散散步.*对方决定/);
    for (const draw of [hermit, lovers]) {
      const silence = explain("发了三条消息都没回，我还要主动联系吗？", draw);
      expect(silence).toContain("先别再发");
      expect(silence).not.toMatch(/方便聊几分钟|散散步/);
    }
  });

  it("leaves the relationship open when the question only mentions reaching out", () => {
    for (const reversed of [true, false]) {
      const draw = { method: "tarot", index: 13, reversed } as const;
      const answer = explain("今晚要主动联系她吗？", draw);
      expect(answer).toMatch(/日出.*聊天/);
      expect(answer).not.toMatch(/告别|分手|走到了结尾/);
      expect(explain("她叫我不要联系她了，还能主动联系吗？", draw)).toContain("不要再联系");
    }
  });

  it("interprets each slip and all 64 hexagrams, including changing lines", () => {
    for (let number = 1; number <= LOT_COUNT; number++) {
      const lot = lotByNumber(number)!;
      const text = explain(question, { method: "lot", number });
      expect(text).toContain(`第 ${number} 签，${lot.level}签`);
      expect(text).toContain(lot.poem[3]);
    }
    for (const hexagram of HEXAGRAMS) {
      const values = [...TRIGRAMS[hexagram.lower].lines, ...TRIGRAMS[hexagram.upper].lines];
      const lines = values.map((line) => line === 1 ? 7 : 8);
      const reading = explain(question, { method: "coins", lines });
      expect(reading).toContain(fullName(hexagram));
      expect(reading).toContain("六爻都静");
      expect(reading).not.toContain("变成「");
    }
    expect(explain(question, rain)).toContain("变成「水火既济」");
  });
});

describe("the facts of a question take priority over general reading templates", () => {
  it("writes a birthday wish from the drawn image and lets the player add a real memory", () => {
    const prompt = "我和他恋爱半年了，今天是他生日，写点什么祝福比较好？";
    const [image, wish, personal] = explain(prompt, { ...moon, index: 5 }).split("\n\n");
    expect(image).toContain("钥匙");
    expect(wish).toMatch(/「生日快乐！.*这半年.*扇门.*」/);
    expect(personal).toContain("你们真做过的小事");
    expect(explain(prompt, moon).split("\n\n")[1]).toContain("看月亮");
  });

  it("gives a usable greeting without inventing romance or shared history", () => {
    const draws: Outcome[] = [
      rain, { method: "lot", number: 48 }, ...TAROT.map(({ index }) => ({ ...moon, index })),
    ];
    for (const draw of draws) {
      const answer = explain("同事的生日贺卡怎么写？", draw).split("\n\n");
      expect(answer).toHaveLength(3);
      expect(answer[1]).toMatch(/「生日快乐！愿.+。」/);
      expect(answer[1]).not.toMatch(/恋人|恋爱|和你一起|男友|女友|…/);
    }
  });

  it("keeps birthday messages subject to contact boundaries and actual wording intent", () => {
    expect(explain("她说别再联系了，今天是她生日，帮我写一句祝福。", moon)).toContain("不要再联系");
    expect(explain("发了三条消息都没回，生日祝福怎么写？", moon)).toContain("先别追发");
    expect(explain("今天是他生日，要不要给他发消息？", moon)).toContain("想聊，就发");
    for (const prompt of [
      "过生日要不要给他发个祝福？", "她给我写了生日祝福，怎么回？",
      "我该怎么回复同事的生日祝福？", "他过生日，送什么礼物好？",
    ]) {
      expect(explain(prompt, moon)).not.toContain("「生日快乐！");
    }
  });

  it("keeps the result but never encourages renewed contact after an explicit no", () => {
    const draws: Outcome[] = [
      { method: "lot", number: 1 }, rain,
      ...TAROT.flatMap(({ index }) => [false, true].map(reversed => ({ method: "tarot" as const, index, reversed }))),
    ];
    for (const draw of draws) {
      const answer = explain("她已经明确说不要联系了，我还该给她发消息吗？", draw);
      const [image, context, action] = answer.split("\n\n");
      expect(image).toContain(draw.method === "lot" ? "第 1 签" :
        draw.method === "coins" ? "变成「水火既济」" :
          `「${TAROT[draw.index].name}」${draw.reversed ? "逆位" : "正位"}`);
      expect(context).toContain("表达了拒绝");
      expect(action).toContain("不要再联系");
      expect(answer).not.toMatch(/想聊，就发|就发一句|主动联系|重新发出邀请/);
    }
  });

  it("distinguishes a block, a request for space, and who set the boundary", () => {
    expect(explain("他把我拉黑了，可以换个号找他吗？", moon)).toContain("别换账号");
    expect(explain("她说「请勿打扰」，我还该主动联系吗？", moon)).toContain("不要再联系");
    expect(explain("他说：「我不想再联系了。」我该怎么办？", moon)).toContain("表达了拒绝");
    expect(explain("她对我说别再联系，能再给她发一条吗？", moon)).toContain("不要再联系");
    expect(explain("我还没发消息，但她说过别来打扰她", moon)).toContain("不要再联系");
    expect(explain("表白被拒了，还要继续追吗？", moon)).toContain("不要再联系");
    expect(explain("我把他拉黑了，想起他怎么办？", moon)).toContain("你给这段相处");
    expect(explain("我不想再联系他了，怎么开口？", moon)).not.toContain("对方已经表达了拒绝");
  });

  it("does not infer refusal or a sent message from a negative, a draft or a fear", () => {
    for (const prompt of [
      "她从没说过不要联系，我该发消息吗？",
      "我没有被拉黑，他也没有拒绝我，要不要主动联系？",
      "我还没发消息，只是怕他不回。",
      "如果我给他发消息他不回怎么办？",
      "他的手机开了请勿打扰模式，我要发消息吗？",
      "他会不会拒绝我？",
    ]) {
      expect(explain(prompt, moon)).not.toMatch(/表达了拒绝|拉黑已经|不要再联系|消息已经送出|几条消息都没有回音/);
    }
  });

  it("keeps repeated non-replies distinct from explicit refusal and incoming messages", () => {
    const justice = { ...moon, index: 11 };
    const silence = explain("我刚给他发了三条消息都没回，还要再发一条吗？", justice);
    expect(silence).toMatch(/几条消息都没有回音/);
    expect(silence).toContain("先别追发");
    expect(silence).not.toMatch(/表达了拒绝|想聊，就发/);
    expect(explain("她发了三条消息，我一直没回，怎么回？", justice)).toContain("轮到你选");
    expect(explain("发了一条消息，他还没回复，怎么办？", moon)).toContain("消息已经送出");
    expect(explain("他没回复，我该继续发消息吗？", moon)).toContain("先别追发");
    expect(explain("我发了三条消息，他都回了。还想再发一条。", justice)).not.toContain("几条消息都没有回音");
  });

  it("distinguishes preparing, following up, being turned down and declining an offer", () => {
    const waiting = explain("面试结束一周了，一直没消息。我今天要主动问进度吗？", rain);
    expect(waiting).toContain("招聘进度");
    expect(waiting).not.toContain("确认面试时间");
    expect(explain("明天第一轮面试，我要讲哪些事？", rain)).toContain("面试");
    expect(explain("一周前投了简历，人事没有回复，怎么办？", rain)).toContain("申请进度");
    expect(explain("面试被拒了，能问招聘方要反馈吗？", rain)).toContain("值得改进");
    expect(explain("我婉拒了一份 offer，还能再谈吗？", rain)).toContain("岗位是否还开放");
    expect(explain("面试官说请勿打扰，还可以问进度吗？", rain)).toContain("不要再联系");
  });

  it("does not route salary negotiation or a comparison back to interview preparation", () => {
    const deciding = explain("我拿到了两份 offer，一份离家近，一份工资高，该怎么选？", rain);
    expect(deciding).toMatch(/录用条件.*\n\n.*通勤/);
    for (const input of [
      "已经拿到 OFFER 了，起薪比预期低，还能和 HR 谈薪吗？",
      "收到录用通知了，起薪低于预期，要不要争取一下？",
    ]) {
      const answer = explain(input, rain);
      expect(answer).toContain("起薪还有调整空间吗");
      expect(answer).not.toMatch(/准备一个|面试时|面试时间/);
    }
    expect(explain("收到录用通知了，要不要接受？", rain)).toContain("入职日期");
    expect(explain("等了一周终于收到录用通知，起薪还能谈吗？", rain)).toContain("起薪还有调整空间吗");
    expect(explain("还没拿到 offer，要不要问问进度？", rain)).toContain("等面试结果");
  });

  it("ties salary negotiation to accumulated experience, uncertain terms or direct action", () => {
    const prompt = "收到录用通知了，起薪低于预期，要不要争取一下？";
    const experience = explain(prompt, { method: "coins", lines: [7, 7, 7, 8, 8, 7] }).split("\n\n");
    const terms = explain(prompt, { method: "coins", lines: [7, 8, 8, 8, 7, 8] }).split("\n\n");
    const active = explain(prompt, { method: "coins", lines: [7, 7, 7, 7, 7, 7] }).split("\n\n");
    expect(experience[0]).toContain("山天大畜");
    expect(experience[1]).toMatch(/积累.*成果/);
    expect(experience[2]).toContain("直接接手");
    expect(terms[0]).toContain("水雷屯");
    expect(terms[1]).toMatch(/固定工资.*考核/);
    expect(terms[2]).toContain("固定的部分");
    expect(active[1]).toContain("职责");
    for (const answer of [experience, terms, active]) expect(answer[2]).toContain("起薪还有调整空间吗");
    const changing = explain(prompt, { method: "coins", lines: [7, 9, 9, 8, 6, 9] }).split("\n\n");
    expect(changing[0]).toMatch(/山天大畜.*水雷屯/);
    expect(changing.slice(1)).toEqual(terms.slice(1));
  });
});

describe("private visits", () => {
  function storage() {
    const values = new Map<string,string>();
    vi.stubGlobal("window", { localStorage: {
      getItem: (key: string) => values.get(key),
      setItem: (key: string, value: string) => values.set(key, value),
    } });
    return values;
  }
  it("stores only the selected method, drops extras, de-duplicates and keeps the latest 20", () => {
    const values = storage();
    values.set("catoracle.history.v1", "legacy");
    for (let i = 0; i < 24; i++) expect(saveVisit({ ...visit, id: String(i) })).toBe(true);
    const dirty = { ...visit, id: "5", outcome: { ...moon, config }, apiKey: config.apiKey, partial: true };
    expect(saveVisit(dirty)).toBe(true);
    const visits = readVisits();
    expect(visits).toHaveLength(20);
    expect(visits[0]).toEqual({ ...visit, id: "5", partial: true });
    expect(visits[1].id).toBe("23");
    expect(new Set(visits.map((row) => row.id)).size).toBe(20);
    expect(values.get("catoracle.history.v1")).toBe("legacy");
    expect([...values.values()].join("")).not.toContain(config.apiKey);
  });
  it("archives local tarot without a reply alongside legacy examples and real model answers", () => {
    storage();
    const local = { ...visit, id: "local", date: "2028-02-29", content: "", modelName: "本地牌义" };
    const model = { ...visit, id: "model", content: "真实回答", isDemo: false, modelName: "模型" };
    expect(saveVisit(visit)).toBe(true);
    expect(saveVisit(model)).toBe(true);
    expect(saveVisit(local)).toBe(true);
    expect(saveVisit({ ...local, isDemo: false })).toBe(false);
    expect(saveVisit({ ...local, partial: true })).toBe(false);
    expect(saveVisit({ ...local, outcome: rain })).toBe(false);
    expect(saveVisit({ ...local, outcome: { method: "lot", number: 1 } })).toBe(false);
    expect(readVisits()).toEqual([local, model, visit]);
  });
  it("handles invalid data, blocked storage and quota failures", () => {
    const values = storage();
    saveVisit(visit);
    const key = [...values.keys()][0];
    values.set(key, JSON.stringify([{}, visit, visit, { ...visit, id: "bad", outcome: { method: "coins", lines: [9] } }]));
    expect(readVisits()).toEqual([visit]);
    expect(saveVisit({ ...visit, content: "   " })).toBe(false);
    values.set(key, "[broken");
    expect(readVisits()).toEqual([]);
    vi.stubGlobal("window", { localStorage: { getItem: () => null, setItem() { throw Error("quota"); } } });
    expect(saveVisit(visit)).toBe(false);
    vi.stubGlobal("window", { get localStorage() { throw Error("blocked"); } });
    expect(saveVisit(visit)).toBe(false);
    expect(readVisits()).toEqual([]);
  });
});

describe("single-method model bridge", () => {
  it("keeps nine distinct questions per cat for today and for a chosen date", () => {
    for (const host of Object.values(hosts)) {
      const all = [...host.examples, ...host.pets.flatMap((pet) => pet.examples)];
      expect(all).toHaveLength(9);
      expect(new Set(all).size).toBe(9);
      expect(new Set(all.map(forChosenDay)).size).toBe(9);
      for (const prompt of all) {
        expect(forChosenDay(prompt)).not.toMatch(/今年|最近|明天|今天|今日|现在|今晚|这周/);
        if (prompt.includes("周末")) expect(forChosenDay(prompt)).toContain("那个周末");
      }
    }
  });
  it("sends a private reflection request without a placeholder or invented details", async () => {
    const model = vi.fn<typeof fetch>().mockResolvedValue(completion(["收到"]));
    const response = await handleConsult(request({ question: SILENT_QUESTION, outcome: { ...moon, reversed: true } }), model);
    expect(await response.text()).toContain("收到");
    const { messages } = JSON.parse(model.mock.calls[0][1]?.body as string);
    expect(JSON.stringify(messages)).not.toMatch(/心中默念|你已经能分清|联系问题里具体的细节/);
    expect(messages[0].content).toMatch(/自己对照.*小行动.*猜测心事/);
    expect(messages[0].content).toContain("「月亮」逆位");
    expect(JSON.parse(messages[1].content)).toEqual({ silent: true });
  });

  it("keeps the date and gives the configured model a playful, non-predictive daily question", async () => {
    for (const prompt of [DAILY_QUESTION, "我那天的运势怎么样？"]) {
      const date = prompt === DAILY_QUESTION ? undefined : "2027-01-02";
      const model = vi.fn<typeof fetch>().mockResolvedValue(completion(["收到"]));
      const response = await handleConsult(request({ question: prompt, date, outcome: rain }), model);
      expect(await response.text()).toContain("收到");
      const { messages } = JSON.parse(model.mock.calls[0][1]?.body as string);
      expect(messages[0].content).toMatch(/生活里的趣事.*小行动.*不要预言/);
      expect(messages[0].content).toContain(date ? "那天的运势" : "今天的运势");
      if (date) {
        expect(messages[0].content).toContain(date);
        expect(messages[0].content).not.toContain("今天是北京时间");
      }
      expect(messages[0].content).toContain("水火既济");
      expect(JSON.parse(messages[1].content)).toEqual({ question: prompt, date });
    }
  });

  it("sends only the question and one verified method and streams cumulative plain text", async () => {
    const model = vi.fn<typeof fetch>().mockResolvedValue(completion(["月亮", "升起来了。", "\n\n想聊，就发。"]));
    const site = bridge(model);
    vi.stubGlobal("fetch", site);
    const updates: string[] = [];
    const extra = { ...visit, outcome: { ...moon, meaning: "fake clue", lines: [7] }, date: "2026-06-01" };
    const output = await streamVisit(extra, config, new AbortController().signal, (full) => updates.push(full));
    expect(updates).toEqual(["月亮", "月亮升起来了。", "月亮升起来了。\n\n想聊，就发。"]);
    expect(output).toBe(updates.at(-1));
    const [path, body] = site.mock.calls[0];
    expect(path).toBe("/api/consult");
    expect(JSON.parse(body?.body as string)).toEqual({
      question, date: extra.date, outcome: moon,
      config: { apiKey: config.apiKey, baseUrl: config.baseUrl, model: config.model },
    });
    const [url, options] = model.mock.calls[0];
    expect(String(url)).toBe("https://api.deepseek.com/chat/completions");
    expect(options).toMatchObject({ redirect: "manual", cache: "no-store", credentials: "omit" });
    const prompt = JSON.parse(options?.body as string);
    expect(prompt).toMatchObject({ model: config.model, stream: true, thinking: { type: "disabled" } });
    expect(prompt.response_format).toBeUndefined();
    expect(prompt.messages[0].content).toContain("月见");
    expect(prompt.messages[0].content).toContain("「月亮」正位");
    expect(prompt.messages[1].content).toContain(question);
    expect(JSON.stringify(prompt)).not.toMatch(/fake clue|六爻|签诗|test-fake-private-value/);
  });

  it("reconstructs lot and coin clues without adding any other method", async () => {
    for (const [outcome, expected] of [[{ method: "lot", number: 3 }, lotByNumber(3)!.poem[0]], [rain, "水火既济"]] as const) {
      const model = vi.fn<typeof fetch>().mockResolvedValue(completion(["收到"]));
      const response = await handleConsult(request({ outcome }), model);
      expect(await response.text()).toContain("收到");
      const body = model.mock.calls[0][1]?.body as string;
      expect(body).toContain(expected);
      expect(body).not.toMatch(/塔罗|月亮牌|变星|梅花易数/);
    }
  });

  it.each([
    { outcome: { method: "lot", number: 0 } },
    { outcome: { method: "coins", lines: [7, 7, 7, 7, 7, 10] } },
    { outcome: { method: "coins", lines: [7, 7, 7] } },
    { outcome: { ...moon, index: 22 } },
    { outcome: { ...moon, reversed: 0 } },
    { outcome: { method: "unknown" } },
    { question: "  " }, { question: "猫".repeat(1201) }, { date: "2025-02-29" },
    { config: { ...config, baseUrl: "https://local.example" } },
  ])("rejects malformed input before forwarding it", async (input) => {
    const model = vi.fn<typeof fetch>();
    const response = await handleConsult(request(input), model);
    expect(response.status).toBe(400);
    expect(model).not.toHaveBeenCalled();
  });

  it("rejects cross-site requests and never follows redirects", async () => {
    const model = vi.fn<typeof fetch>().mockResolvedValue(new Response(null, { status: 307 }));
    expect((await handleConsult(request({}, { origin: "https://other.example" }), model)).status).toBe(403);
    expect(model).not.toHaveBeenCalled();
    expect((await handleConsult(request({}), model)).status).toBe(502);
    expect(model).toHaveBeenCalledTimes(1);
  });

  it("never streams an echoed provider key across chunks", async () => {
    const model = vi.fn<typeof fetch>().mockResolvedValue(completion(["before: test-fake-", "private-value"]));
    const raw = await (await handleConsult(request({}), model)).text();
    expect(raw).toContain("before: ");
    expect(raw).not.toContain("test-fake-");
    expect(raw).not.toContain("private-value");
    expect(raw).toContain("error");
    expect(raw).not.toContain("done");
  });

  it("decodes fragmented Chinese text and handles multiple records per read", async () => {
    const bytes = new TextEncoder().encode('{"content":"灯火"}\n{"content":"渐明"}\n{"done":true}\n');
    vi.stubGlobal("fetch", async () => new Response(new ReadableStream({
      start(controller) {
        controller.enqueue(bytes.slice(0, 13));
        controller.enqueue(bytes.slice(13));
        controller.close();
      },
    })));
    const update = vi.fn();
    expect(await streamVisit(visit, config, new AbortController().signal, update)).toEqual("灯火渐明");
    expect(update.mock.calls).toEqual([["灯火"], ["灯火渐明"]]);
  });

  it("doesn't send a request if the user left or no API key is configured", async () => {
    const model = vi.fn();
    vi.stubGlobal("fetch", model);
    const controller = new AbortController();
    await expect(streamVisit(visit, DEFAULT_CONFIG, controller.signal, vi.fn())).rejects.toThrow(/API Key/);
    controller.abort();
    await expect(streamVisit(visit, config, controller.signal, vi.fn())).rejects.toMatchObject({ name: "AbortError" });
    expect(model).not.toHaveBeenCalled();
  });

  it("discards provider errors and handles empty replies without declaring success", async () => {
    const model = vi.fn<typeof fetch>()
      .mockResolvedValueOnce(new Response(config.apiKey, { status: 401 }))
      .mockResolvedValueOnce(completion([" "]));
    const unauthorized = await handleConsult(request({}), model);
    expect(unauthorized.status).toBe(401);
    expect(await unauthorized.text()).not.toContain(config.apiKey);
    const empty = await (await handleConsult(request({}), model)).text();
    expect(empty).toContain("error");
    expect(empty).not.toContain("done");
  });

  it.each(["", "length"])("reports interrupted output after preserving visible text", async (finish) => {
    vi.stubGlobal("fetch", bridge(async () => completion(["只有半句"], finish)));
    const update = vi.fn();
    await expect(streamVisit(visit, config, new AbortController().signal, update)).rejects.toThrow();
    expect(update).toHaveBeenLastCalledWith("只有半句");
  });

  it("cancels even when the provider has stopped sending events", async () => {
    const stop = new AbortController();
    const cancel = vi.fn();
    const upstream = new Response(new ReadableStream({
      start(controller) { controller.enqueue(new TextEncoder().encode('data: {"choices":[{"delta":{"content":"一句"}}]}\n\n')); },
      cancel,
    }), { headers: { "Content-Type": "text/event-stream" } });
    vi.stubGlobal("fetch", bridge(async () => upstream));
    const update = vi.fn(() => stop.abort());
    await expect(streamVisit(visit, config, stop.signal, update)).rejects.toMatchObject({ name: "AbortError" });
    expect(update).toHaveBeenCalledTimes(1);
    expect(cancel).toHaveBeenCalledTimes(1);
  });
});
