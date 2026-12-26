import { afterEach, describe, expect, it, vi } from "vitest";
import { DEFAULT_CONFIG } from "../src/lib/client";
import {
  explain, readVisits, saveVisit, streamVisit, tarotMeaning, type Outcome, type Visit,
} from "../src/lib/game";
import { removeOldReadings } from "../src/lib/game/history";
import { handleConsult } from "../src/lib/game/consult";
import { DAILY_QUESTION, SILENT_QUESTION } from "../src/lib/game/silent";
import { forChosenDay, hosts } from "../src/components/game/hosts";
import { lotByNumber } from "../src/lib/ritual/lots";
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
    for (const outcome of [moon]) {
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
    expect(explain(DAILY_QUESTION + "她叫我不要联系她了，还能主动联系吗？", moon)).toContain("不要再联系");
    expect(explain("心中默念的那句话，该发消息告诉他吗？", moon)).not.toEqual(explain(SILENT_QUESTION, moon));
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
    for (const prompt of ["我家猫今天会不会拆家", "这趟旅行会顺利吗？"]) {
      expect(explain(prompt, rain)).toEqual(explain(SILENT_QUESTION, rain));
    }
  });

  it("lets the player name their own mood under the reversed Sun", () => {
    const [image, message] = explain(question, { ...moon, index: 19, reversed: true }).split("\n\n");
    expect(image).toMatch(/太阳.*逆位.*别勉强装开心/);
    expect(message).toContain("此刻的心情");
    expect(message).not.toContain("开心事");
  });

  it("keeps the guidance for the tarot petting shortcuts on topic", () => {
    const examples: [keyof typeof hosts, Outcome, RegExp[]][] = [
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
      ...TAROT.map(({ index }) => ({ ...moon, index })),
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
  it("removes only pre-update lots and coins, even after reopening", () => {
    const values = storage();
    const key = "catoracle.visits.v1";
    values.set(key, JSON.stringify([visit, { ...visit, id: "old", outcome: rain },
      { ...visit, id: "slip", outcome: { method: "lot", number: 1 } }]));
    removeOldReadings();
    expect(JSON.parse(values.get(key)!)).toEqual([visit]);
    const fresh = { ...visit, id: "fresh", outcome: rain };
    expect(saveVisit(fresh)).toBe(true);
    removeOldReadings();
    expect(readVisits()).toEqual([fresh, visit]);
  });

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
  it("preserves all six left-to-right coin rows only when every one matches its line", () => {
    const values = storage();
    const cast: Visit = { ...visit, outcome: { method: "coins", lines: [7, 8, 7, 9, 6, 8] } };
    const tosses = ["背字背", "背字字", "背背字", "字字字", "背背背", "字背字"];
    expect(saveVisit({ ...cast, tosses })).toBe(true);
    expect(readVisits()).toEqual([{ ...cast, tosses }]);
    for (const bad of [
      undefined, null, tosses.join(""), tosses.slice(0, 5), [...tosses, "背字背"],
      ...["字背", "字背背背", "背字X", "字背背\n", "背字字", 7].map(row => [row, ...tosses.slice(1)]),
      [...tosses.slice(0, 5), "背背背"],
    ]) {
      values.set("catoracle.visits.v1", JSON.stringify([{ ...cast, edition: 2, tosses: bad }]));
      expect(readVisits()).toEqual([cast]);
    }
    expect(saveVisit({ ...cast, tosses: new Array(6) })).toBe(true);
    expect(readVisits()).toEqual([cast]);
    expect(saveVisit({ ...visit, tosses })).toBe(true);
    expect(readVisits()).toEqual([visit]);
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
  it("keeps the visual order of coins local even for a model-backed reading", async () => {
    const site = bridge(vi.fn<typeof fetch>().mockResolvedValue(completion(["收到"])));
    vi.stubGlobal("fetch", site);
    const tosses = ["背背背", "字字字", "背背背", "字字字", "背背背", "字字字"];
    await streamVisit({ ...visit, outcome: rain, tosses }, config, new AbortController().signal, () => {});
    const sent = JSON.parse(site.mock.calls[0][1]?.body as string);
    expect(sent.outcome).toEqual(rain);
    expect(sent).not.toHaveProperty("tosses");
  });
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
    expect(messages[0].content).toMatch(/自己对照.*不猜测心事/);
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
      expect(messages[0].content).toMatch(/简体中文.*简短/);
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
