export interface TarotCard {
  index: number;
  numeral: string;
  name: string;
  english: string;
  catName: string;
  uprightMeaning: string;
  reversedMeaning: string;
}

const CARDS: [string, string, string, string, string][] = [
  ["愚者", "The Fool", "流浪小猫", "新的开始、冒险、天真", "冒失、犹豫、错过起点"],
  ["魔术师", "The Magician", "变戏法的猫", "创造力、行动、资源齐备", "空谈、技巧误用、分心"],
  ["女祭司", "The High Priestess", "守月的猫", "直觉、秘密、静观", "忽视直觉、表里不一"],
  ["女皇", "The Empress", "晒太阳的猫后", "丰盛、滋养、享受", "依赖、停滞、过度放纵"],
  ["皇帝", "The Emperor", "坐镇纸箱的猫王", "秩序、权威、掌控", "专断、僵化、失控"],
  ["教皇", "The Hierophant", "敲木鱼的老猫", "传统、指引、规矩", "打破常规、教条束缚"],
  ["恋人", "The Lovers", "互相蹭蹭的两只猫", "选择、契合、真心", "失衡、动摇、价值冲突"],
  ["战车", "The Chariot", "全速冲刺的猫", "意志、胜利、推进", "方向混乱、用力过猛"],
  ["力量", "Strength", "摸狮子的猫", "勇气、温柔的坚持", "自我怀疑、急躁"],
  ["隐士", "The Hermit", "提灯的猫", "内省、独处、寻找答案", "孤立、逃避、闭门造车"],
  ["命运之轮", "Wheel of Fortune", "追尾巴的猫", "转机、循环、时运", "时运不济、抗拒变化"],
  ["正义", "Justice", "端着小秤的猫", "公平、因果、理性", "偏颇、逃避责任"],
  ["倒吊人", "The Hanged Man", "倒挂猫爬架的猫", "换个角度、暂停、牺牲", "拖延、无谓的坚持"],
  ["死神", "Death", "正在换毛的猫", "结束与新生、转化", "抗拒结束、藕断丝连"],
  ["节制", "Temperance", "慢慢倒水的猫", "平衡、调和、耐心", "失衡、过度、急于求成"],
  ["恶魔", "The Devil", "偷吃罐头的猫", "欲望、执着、诱惑", "挣脱束缚、清醒"],
  ["高塔", "The Tower", "推倒杯子的猫", "突变、打破旧局", "侥幸躲过、拖延崩塌"],
  ["星星", "The Star", "数星星的猫", "希望、疗愈、灵感", "失望、信心不足"],
  ["月亮", "The Moon", "对月发呆的猫", "迷惑、潜意识、不安", "迷雾渐散、真相浮现"],
  ["太阳", "The Sun", "晒肚皮打滚的猫", "喜悦、成功、坦率", "热情减退、小有阴霾"],
  ["审判", "Judgement", "被铃声叫醒的猫", "觉醒、召唤、复盘", "自我苛责、错过召唤"],
  ["世界", "The World", "团成一圈的猫", "圆满、完成、新的循环", "差一步、收尾未竟"],
];

const NUMERALS = [
  "0", "I", "II", "III", "IV", "V", "VI", "VII", "VIII", "IX", "X",
  "XI", "XII", "XIII", "XIV", "XV", "XVI", "XVII", "XVIII", "XIX", "XX", "XXI",
];

export const TAROT: TarotCard[] = CARDS.map(([name, english, catName, uprightMeaning, reversedMeaning], index) => ({
  index,
  numeral: NUMERALS[index],
  name,
  english,
  catName,
  uprightMeaning,
  reversedMeaning,
}));
