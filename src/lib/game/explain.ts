import { coinEvidence, coinReading } from "./coin-reading";
import { lotDetails, topics } from "./lot-details";
import { baseMeaning, meaningKeywords } from "./tarot-meanings";
import { lotByNumber } from "../ritual/lots";
import { TAROT } from "../ritual/tarot";
import { cardNote, type Pace } from "./card-notes";
import { heartScene, moonConversation, messageStep } from "./associations";
import type { Outcome } from "./visit";
import { birthdayAdvice, contactAdvice, normalizePrompt, recruitmentAdvice } from "./situations";
import { quickQuestion } from "./silent";
import { silentCard } from "./silent-cards";

export function tarotMeaning(index: number, reversed: boolean): string {
  return cardNote(TAROT[index].name, reversed).text;
}

type CardDraw = Extract<Outcome, { method: "tarot" }>;

function describe(outcome: CardDraw) {
  const card = TAROT[outcome.index];
  const note = cardNote(card.name, outcome.reversed);
  const label = `「${card.name}」${outcome.reversed ? "逆位" : "正位"}。`;
  return { text: label + note.text, image: label + note.text.split("。")[0] + "。", pace: note.pace };
}

export function evidence(outcome: Outcome, question = ""): string {
  if (outcome.method === "lot") {
    const lot = lotByNumber(outcome.number)!;
    const { plain, story, related, answers } = lotDetails[lot.number];
    return [
      `第 ${lot.number} 签${lot.grade ? "，" + lot.grade + "签" : ""}。`,
      `签诗「${lot.poem.join("，")}」。`,
      "逐句白话：" + plain.join(""),
      `${related ? "借典" : "典故"}「${story[0]}」：${story[1]}`,
      "总说：" + lot.reading,
      "问事：" + topics.map((topic, i) => topic + "：" + answers[i]).join("\n"),
    ].join("\n");
  }
  if (outcome.method === "coins") return coinEvidence(outcome.lines, question);
  const card = TAROT[outcome.index];
  return [
    `${card.numeral} ${describe(outcome).image}`,
    "关键词：" + meaningKeywords(card, outcome.reversed),
    "基础牌义：" + baseMeaning(card, outcome.reversed),
  ].join("\n");
}

function daily(pace: Pace, day: string): [string, string] {
  if (pace === "act") return [
    `给${day}许个小愿吧。要是能亲手给自己添一点欢喜，你会选什么？`,
    "挑一首一听就想跟着哼的歌。把它放给自己听，喜欢的那一段可以再来一次。",
  ];
  if (pace === "look") return [
    `想试试${day}的手气吗？从牌上挑一种你最喜欢的颜色，我们来找找它藏在哪儿。`,
    "留意身边同色的小东西。找到第一样，就拍一张照片，给它起个可爱的名字。",
  ];
  return [
    `我想送你${day}的一小段月光。哪怕只够照亮窗台，也够一只猫舒舒服服趴一会儿。`,
    "睡前把手机搁到一边，靠窗坐两分钟。挑一盏远处的小灯，悄悄跟它道声晚安。",
  ];
}

/** Every question gets a concrete reflection and a next step in the pace of its result. */
function apply(question: string, outcome: CardDraw, pace: Pace): [string, string] | ReturnType<typeof moonConversation> {
  const choose = (act: string, look: string, wait: string) => ({ act, look, wait })[pace];
  const card = TAROT[outcome.index].name;
  const reversed = outcome.reversed;
  const cat = /猫|喵|主子/u.test(question);
  const homePet = cat || /狗|犬|毛孩子|宠物/u.test(question);

  // A question like “我出门以后猫会不会拆家？” is about the cat, not the trip.
  if (
    (/拆家/u.test(question) && !/狗|犬/u.test(question)) ||
    (cat && /推倒|打翻|捣乱|闯祸|搞破坏|挠|抓坏|乱抓|抓沙发|跑酷|咬坏|闹腾/u.test(question))
  ) {
    return [
      choose(
        "猫咪也会找机会。窗台上刚挪过的花瓶，或是纸箱角落里的一点响动，都够它忙上半天。",
        "你家那位最近最爱盯着什么？是桌边晃动的线头，还是窗台那只刚挪过的花瓶？猫的目光有时候比我的话更准。",
        "要我猜，最悬的是窗台上的花瓶。猫咪只是想挤过去晒晒太阳，尾巴一甩，花瓶就得跟着搬家。",
      ),
      choose(
        "陪它玩一小会儿，再把旧纸箱留给它当城堡。今晚看看它先去巡视哪个角落。",
        "蹲到猫咪的高度看看屋子。把容易碰倒的东西收一收，再留个可以放心打滚的地方。",
        "我会先把易碎的东西挪开，给它空出一个可以来回跑的地方。我们猫偶尔也需要一条跑道。",
      ),
    ];
  }
  if (homePet && /喜欢我|亲近|亲我|爱我|不理我|怕我|躲着我|躲我|粘我|黏我/u.test(question)) {
    return [
      "换到它的角度看看，跟你待在一间屋里，找个舒服的地方慢慢睡过去，也可以是亲近。它什么时候会自己朝你走来？",
      "今晚试试坐到它附近，留出一点距离，让它决定要不要靠过来。记住它最放松时，你们各自在做什么。",
    ];
  }
  if (homePet && /独自|在家|出门后|我不在|留守|无聊|寂寞|自己玩|拆家/u.test(question)) {
    return [
      "你离开后，它平时最常待的地方是哪儿？看看它是喜欢靠着你的旧衣服睡觉，还是常在门边等动静。",
      "把它熟悉的小窝留在原处，收好容易打翻的东西。回家后先陪它玩一会儿，看看它最想带你去哪儿。",
    ];
  }
  const stage = recruitmentAdvice(normalizePrompt(question), pace);
  if (stage) return stage;
  const changeJobs =
    /换(?:一?[个份家])?(?:工作|公司|岗位|单位|职业)|跳槽|离职|辞职|转行|转岗|转职|另找工作|接.{0,4}新工作/u.test(
      question,
    );
  if (!changeJobs && /面试|应聘|求职|简历|offer/iu.test(question)) {
    if (/卡壳|答不上|脑子一片空白/u.test(question)) {
      return [
        choose(
          "面试突然卡壳，先把你已经想清楚的部分说出来。让对方听见你准备从哪里开始。",
          "面试卡壳的时候，先分清你没听懂问题，还是暂时想不起例子。两种情况可以有两种开场白。",
          "面试里安静几秒并不可怕。给自己一个停顿，往往比匆忙猜一个答案更能把话接下去。",
        ),
        "没听清就问「您想了解我的做法，还是最后的结果？」一时想不起，就说「让我想十秒，找个具体的例子。」",
      ];
    }
    if (/哪段|什么经历|怎么讲/u.test(question)) return [
      "选一段和岗位最有关、又能说清你做了什么的经历。面试官追问一个细节，你能接着讲下去吗？",
      choose(
        "从你主动解决过的一次麻烦讲起。先说当时卡在哪里，再讲你做的选择和最后的变化。",
        "把两段经历各讲半分钟。哪一段更能回答招聘要求里的第一条，就先讲那一段。",
        "不用把所有经历都塞进去。挑一次走过弯路、后来想出办法的事，讲清你下次会怎么做。",
      ),
    ];
    return [
      card === "月亮"
        ? "面试官低头记笔记时，你可能像看水里的月亮一样，越看越不确定。只凭一个表情，很难知道对方在想什么。"
        : "面试前，最难猜的是对方会问什么。换个方向想，面试结束时，你最希望对方记住你做成的哪一件事？",
      choose(
        "选一段符合岗位要求的真实经历，讲给朋友听。先说遇到了什么难处，再说你做了什么、最后有什么变化。",
        "找出岗位要求里最重要的一条，为它准备一个亲身经历，再想一个你想问对方的问题。",
        "准备一个讲得清楚的例子就好。确认面试时间、地点和要带的东西，给自己留点休息的时间。",
      ),
    ];
  }
  if (changeJobs) {
    return [
      card === "正义"
        ? "把现在的工作和新机会放上天平。一个是你每天亲身经历的日子，另一个有多少还只是想象？"
        : "你想离开现在的工作，还是已经被另一种生活吸引了？如果明天能改掉眼前最烦的一件事，你还想走吗？",
      choose(
        "先找一位做那份工作的人，问问他最普通的一天是怎么过的。听完还心动，就试着投一份简历。",
        "写下新工作必须满足的两件事，再用真实的岗位去比。看看你喜欢的是它的名字，还是每天要做的事。",
        "可以先打听，辞职的事缓一缓。问问新团队上周碰到的难题是怎么解决的，听一件真事，比听一句保证更有用。",
      ),
    ];
  }
  if (/加薪|涨薪|调薪|谈工资|涨工资/u.test(question)) {
    return [
      choose(
        "想谈加薪，刚做完一件能看见结果的事，就是个自然的开头。你替团队省了多少时间，或多接下了哪一份责任？",
        "谈加薪前，把入职时的工作和今天的工作放在一起。哪一项变化最值得让老板知道？",
        "如果刚忙完一场争执，先别在走廊里匆匆谈加薪。约一段彼此都能专心听的时间。",
      ),
      "可以这样开口：「这段时间我多负责了两件事，想和您聊聊薪资调整。」若今天定不下来，就问清评估标准和下次再谈的时间。",
    ];
  }
  if (/同事|团队|同伴/u.test(question) && /意见|分歧|不合|不同意|争执|吵架|争论/u.test(question)) {
    return [
      choose(
        "跟同事意见不同，先挑一件双方都能同意的小事。你们想要的结果一样吗？",
        "同事说「不行」，担心的可能是时间，也可能是质量。先找出你们究竟在哪一点上有分歧。",
        "跟同事争到谁都听不进去时，先停一停。把各自最担心的一件事写下来，看看哪里真的冲突。",
      ),
      "试试问同事：「你的方案最想避免什么问题？」听完再提一个小试验，约好用同一个标准看结果。",
    ];
  }
  if (/职场|工作|老板|同事|项目|上班|下班|创业|事业|加班|升职|加薪|领导/u.test(question)) {
    return [
      "工作里的很多着急，都来自几个人对「做完了」有不同的理解。谁的反馈最能帮你弄清下一步？",
      choose(
        "拿一份能看得见的成果去聊。告诉对方你做到了哪里，再问一句「下一步，您最想先看到什么？」",
        "把手上的事分成自己能做的、需要别人确认的。先问清一件等回复的事，再回来做自己的部分。",
        "今天先收好一个尾巴，把还差什么、需要谁帮忙写清楚。别一着急又揽下三件新活。",
      ),
    ];
  }
  if (card) {
    if (/道歉|赔礼|说对不起/u.test(question) && !/(?:向我|跟我|给我|对我)道歉/u.test(question))
      return moonConversation(card, reversed, "apology");
    if (/独处|想(?:自己|一个人)(?:静静|待|安静)/u.test(question))
      return moonConversation(card, reversed, "alone");
    if (/冷场|接不上话|怎么接话|没话聊/u.test(question))
      return moonConversation(card, reversed, "pauseInChat");
  }
  if (/发.{0,6}(消息|微信|短信|信息)|回.{0,4}消息|主动联系|找.{0,3}聊天|发给[她他]/u.test(question)) {
    if (card === "月亮") {
      return reversed
        ? [
            "水面一静，藏在「在吗」后面的那句话也浮上来了。把这两个字拿掉，你最想说的下一句是什么？",
            "想清楚了，就直接说那一句吧。再给对方一点时间，说出自己的心意。",
          ]
        : [
            "还没按下发送，就怕对方不回？这份担心像水里的倒影。就算隔一晚才收到回复，你还想说这句话吗？",
            "想聊，就发。想试探，先等等。分享一张刚拍的月亮也很好，别拿回复的快慢去量一个人的心意。",
          ];
    }
    if (card === "节制")
      return [
        heartScene(card, true),
        reversed
          ? "如果上条消息还没等到回复，先别续杯了。让对方也有开口的机会。"
          : "想联系就发一句轻松的问候。消息发出去，先把手机放下，等对方把自己的那杯水倒回来。",
      ];
    const step = card && messageStep(card, reversed);
    if (card && step) return [
      heartScene(card, true),
      choose("彼此都愿意聊的话，可以发。", "发之前，先想一想。", "先别急着发。") + step,
    ];
    return [
      "假如这条消息要等到明天才有回音，你还想发吗？想分享一件事，和想立刻得到一个答案，心情很不一样。",
      choose(
        "如果对方愿意联系，就发一句具体的问候吧。比如「路过上次那间小店，想起你了」。说完，给对方一点时间。",
        "先写下真正想说的那句话。想聊，就发。想用回复的快慢试探对方，先等等。",
        "先把话留在草稿里，去做件别的事。等心里安静一点再读，有些话会更容易说清楚。",
      ),
    ];
  }
  if (/桃花|脱单|遇见.{0,4}(人|爱)|姻缘|相亲/u.test(question)) {
    if (card) {
      if (/相亲/u.test(question)) return moonConversation(card, reversed, "date");
      if (/哪里|哪儿|什么地方/u.test(question)) return moonConversation(card, reversed, "place");
      const { scene, action } = moonConversation(card, reversed, "romance");
      return question.includes("那一周")
        ? { scene: scene.replace(/这一?周/gu, "那一周"), action: action.replace(/这一?周/gu, "那一周") }
        : { scene, action };
    }
    if (/相亲/u.test(question)) return [
      "第一次见面，彼此都能自在地说话，就算开了个好头。",
      "周末相亲时，试着问一句「有半天完全空闲，你喜欢怎么过？」聊完看看，你愿不愿意再和这个人一起过一个下午。",
    ];
    if (/哪里|哪儿|什么地方/u.test(question)) return [
      "你做什么事时，即使没有遇到喜欢的人，也会觉得这一趟很值得？",
      choose(
        "去一次能一起动手的活动吧，比如烘焙课或小组徒步。手里有件共同的事，第一句话就容易多了。",
        "试试常去的书店、球场或兴趣小组。能遇见好几次的地方，比只见一面更容易慢慢熟起来。",
        "如果不爱热闹，先从熟悉的小圈子开始。约朋友带一两位新伙伴，一起吃顿轻松的饭。",
      ),
    ];
    return [
      "桃花也得有地方开。翻翻最近的日程，哪件事即使没遇见喜欢的人，你也会愿意去？那是你最容易放松的地方。",
      choose(
        "挑一次感兴趣的活动，跟身边的人聊聊你们共同喜欢的东西。先认识一个人就很好。",
        "想想上次聊得很开心的场景。约朋友再去一次，留意谁让你觉得自在。",
        "不用勉强自己赴每一个约。留一晚给真正想见的人，给自己也算。",
      ),
    ];
  }
  if (
    /恋|爱情|喜欢[他她我]|感情|复合|分手|前任|对象|表白|朋友|婚|暧昧|关系|心意|[爱想][我他她]/u.test(question)
  ) {
    if (card && /表白/u.test(question)) return moonConversation(card, reversed, "confess");
    if (card && /喜欢我/u.test(question)) return moonConversation(card, reversed, "interest");
    if (/表白/u.test(question)) return [
      "想一想，今天你们有没有一段能安静说话、也能从容离开的时间？",
      choose(
        "如果彼此都愿意聊，今天可以坦白说「我喜欢和你在一起，想认真约你一次」。说完别急着要答案。",
        "表白之前，先试着约一次单独见面。留意对方愿不愿意一起挑时间、想去处。",
        "今天先缓一缓。等你能安心听见不同的回答，再挑个让两个人都自在的场合表白。",
      ),
    ];
    if (/喜欢我/u.test(question)) return [
      "别急着把一次对视当作答案。你们上一次自然而然聊起来，是什么时候？",
      "喜欢这件事，还是要听对方自己说。你可以发出一次轻松的邀请，给对方答应或拒绝的空间。",
    ];
    return [
      card
        ? heartScene(card, false)
        : "你在意的人做过什么，让你有了今天这个问题？试着用一句话只说发生的事，再用一句话说你的感受。听听两句话差了多远。",
      choose(
        "在彼此愿意谈的前提下，把自己的感受说出来，再问一句「你当时是怎么想的？」",
        "下次见面时，留意你们能不能说出不同意见，也能不能听完对方的话。比猜一句话背后的意思更有用。",
        "先把想说的话写给自己。等心情平静了再决定要不要开口，也尊重对方留出的距离。",
      ),
    ];
  }
  if (/旅行|旅游|出行|出发|行程|远行|出门|出差|旅途|搬家/u.test(question)) {
    if (/逛逛|散步/u.test(question)) return [
      "周末只是想出去逛逛，走多远都可以。你想去看看人来人往的街市，还是更想在树下安静坐坐？",
      choose("挑一家惦记很久的小店，出门前看一眼营业时间，回程顺便走一条没走过的小路。",
        "先走到最近的路口。如果还想多走几步，就跟着最吸引你的方向去。",
        "给自己留个睡到自然醒的早晨。下午还想出门，就去附近公园坐一会儿。"),
    ];
    if (/独自|一个人/u.test(question)) {
      return [
        "一个人旅行，能自己决定走多快，也得自己照应最容易慌的那一段。你最担心找不到住处，还是赶不上车？",
        "独自旅行，先把第一晚的住址和到达路线存在手机里，给换乘留些时间。第一站安顿好，后面就可以按自己的心情走了。",
      ];
    }
    return [
        "一路顺利，在你心里是什么样子？按时到达、看见最想看的风景，还是能和同行的人好好相处？选出最重要的一件。",
      choose(
        "先安排最期待的那一站，给路上的偶遇留一段空白。记得在出发前再确认一次开放时间。",
        "把路线从头走一遍，找出最赶的一次换乘。留出一点时间，顺手存一条备用路线。",
        "把安排得最满的半天放松一点。先核对天气和交通，再决定哪些地方可以留给下次。",
      ),
    ];
  }
  if (/我家.{0,3}猫|主子|猫咪|毛孩子/u.test(question)) {
    return [
      "猫咪的心事，有时藏在它每天重复的小动作里。最近有没有一个让你停下来多看了几眼的变化？",
      "下次先看看它当时在做什么、周围有什么动静。把今天和平时的样子放在一起，比只猜这一次更有用。",
    ];
  }
  if (/考试|考研|学习|上岸|成绩|读书|作业|论文|答辩/u.test(question)) {
    return [
      "把书合上，挑一处你以为自己已经懂了的地方，讲给我听听。讲到哪里停住了，哪里就是下一步。",
      choose(
        "试着独立做完一道题，再回头看答案。把你这次想对的那一步记住。",
        "翻一翻最近做错的三道题，看看有没有同一种小疏忽，再找一道相似的题试试。",
        "只挑最容易混淆的一点复习。给今天定个结束的时间，明天再来检验。",
      ),
    ];
  }
  if (/买|钱|存款|收入|财运|理财|投资|股票|预算|消费/u.test(question)) {
    return [
      "这件事里，你最想换来的是方便、安心，还是多一种选择？先把这一点说清，别让一时的兴奋替你决定。",
      "把实际花费和可能的代价写在一起，隔一天再看。涉及重要财务决定，请核实信息，别凭这次占卜下注。",
    ];
  }
  const chars = Array.from(question.trim().replace(/\s+/gu, " "));
  const topic = chars.slice(0, 24).join("") + (chars.length > 24 ? "…" : "");
  return [
    `再读一遍「${topic}」。如果今晚只能弄清其中一件事，你最想知道什么？把已经知道的和还在猜的分开，答案就近了一点。`,
    choose(
      "挑一件十分钟内能试、也能随时停下来的事。试完再问自己，还想继续吗？",
      "给两种选择各写一个理由。合上纸，看看哪一句还留在你心里。",
      "给自己留一个晚上。明早再读这个问题，看看最让你着急的那一部分还在不在。",
    ),
  ];
}

export function explain(question: string, outcome: Outcome): string {
  if (outcome.method === "lot") return lotByNumber(outcome.number)!.reading;
  if (outcome.method === "coins") return coinReading(outcome.lines, question).start;
  const quick = quickQuestion(question);
  if (quick === "silent") {
    return [describe(outcome).image, ...silentCard(outcome.index, outcome.reversed)].join("\n\n");
  }
  const { text, image, pace } = describe(outcome);
  if (quick) {
    return [image, ...daily(pace, quick)].join("\n\n");
  }
  const prompt = normalizePrompt(question);
  const boundary = contactAdvice(prompt, pace);
  // A positive reading must never override a stated personal boundary.
  if (boundary) return [image, ...boundary].join("\n\n");
  const birthday = birthdayAdvice(prompt, TAROT[outcome.index].name, pace);
  if (birthday) return [image, ...birthday].join("\n\n");
  const reply = apply(question, outcome, pace);
  if (!Array.isArray(reply)) return [image, reply.scene, reply.action].join("\n\n");
  return [text, ...reply].join("\n\n");
}
