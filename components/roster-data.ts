import stage01 from "../assets/stages/stage-01.png";
import stage02 from "../assets/stages/stage-02.png";
import stage03 from "../assets/stages/stage-03.png";
import stage04 from "../assets/stages/stage-04.png";

import pH01 from "../assets/portraits/H01.png";
import pH02 from "../assets/portraits/H02.png";
import pH03 from "../assets/portraits/H03.png";
import pH04 from "../assets/portraits/H04.png";
import pH04D from "../assets/portraits/H04D.png";
import pH05 from "../assets/portraits/H05.png";
import pH05W from "../assets/portraits/H05W.png";
import pH06 from "../assets/portraits/H06.png";
import pH07 from "../assets/portraits/H07.png";
import pH08 from "../assets/portraits/H08.png";
import pH09 from "../assets/portraits/H09.png";

import pM01 from "../assets/portraits/M01.png";
import pM02 from "../assets/portraits/M02.png";
import pM03 from "../assets/portraits/M03.png";
import pM04 from "../assets/portraits/M04.png";
import pM05 from "../assets/portraits/M05.png";
import pM06 from "../assets/portraits/M06.png";
import pM07 from "../assets/portraits/M07.png";
import pM08 from "../assets/portraits/M08.png";

import sH01 from "../assets/fighters/H01_base.png";
import sH02 from "../assets/fighters/H02_base.png";
import sH03 from "../assets/fighters/H03_base.png";
import sH04 from "../assets/fighters/H04_base.png";
import sH04D from "../assets/fighters/H04D_base.png";
import sH05 from "../assets/fighters/H05_base.png";
import sH06 from "../assets/fighters/H06_base.png";
import sH07 from "../assets/fighters/H07_base.png";
import sH08 from "../assets/fighters/H08_base.png";
import sH09 from "../assets/fighters/H09_base.png";

import sM01 from "../assets/fighters/M01_base.png";
import sM02 from "../assets/fighters/M02_base.png";
import sM03 from "../assets/fighters/M03_base.png";
import sM04 from "../assets/fighters/M04_base.png";
import sM05 from "../assets/fighters/M05_base.png";
import sM06 from "../assets/fighters/M06_base.png";
import sM07 from "../assets/fighters/M07_base.png";
import sM08 from "../assets/fighters/M08_base.png";

import manifest from "../assets/fighters/manifest.json";
import { getLocalizedRivalryBanner, type Locale } from "./i18n";
import { ALL_POSE_SPRITES, CUTIN_H05W, CUTIN_SPRITES, VFX_SPRITES } from "./sprite-registry";

export { CUTIN_H05W, CUTIN_SPRITES, VFX_SPRITES, pH05W };

export type FighterId =
  | "H01" | "H02" | "H03" | "H04" | "H04D" | "H05" | "H06" | "H07" | "H08" | "H09"
  | "M01" | "M02" | "M03" | "M04" | "M05" | "M06" | "M07" | "M08";

export type ProjectileKind =
  | "slash"
  | "potato"
  | "grokbot_ink"
  | "grokbot_cyan"
  | "grokbot_purple"
  | "grokbot_pink"
  | "grokbot_mint"
  | "grokbot_egg"
  | "grokbot_app"
  | "orb_beam"
  | "ultra_slash"
  | "claude_spark"
  | "crimson_spark"
  | "golden_gate"
  | "hex_pulse"
  | "kline"
  | "whale_wave"
  | "mit_monolith"
  | "gpu_chip"
  | "dgx_pan"
  | "blackwell_nuke"
  | "amd_wafer"
  | "mi300x_chip"
  | "cybertruck"
  | "starship"
  | "sink"
  | "llama_wave"
  | "llama_herd"
  | "dragon_crystal"
  | "dragon_pillar"
  | "tome_page"
  | "giant_tome"
  | "mma_wave"
  | "blossom"
  | "book_page"
  | "star4"
  | "gemini_meteor"
  | "bat"
  | "blood_moon"
  | "spinner"
  | "giant_whale_jaw"
  | "chat_bubble"
  | "drool_drop"
  | "fan"
  | "qwen_hex"
  | "prism"
  | "kimi_moon";

export type DownSpecialKind =
  | "counter"   // Parry stance -> time-stop counter strike if hit
  | "heal_rice" // Restore HP + meter (Dafeiyu / Doubao)
  | "charge"    // Rapid meter + buff charge (Sam / Elon / Jensen)
  | "seal_trap" // Ground ban-stamp / bookmark teleport (Dario / Kimi / Qwen)
  | "feint_hop"; // Backstep/teleport feint kick (Tibo / Gemini)

export interface FighterSpec {
  id: FighterId;
  camp: "leader" | "model";
  name: string;
  shortName: string;
  title: string;
  accent: string;
  glow: string;
  portrait: string;
  baseSprite: string;
  maxHp: number;
  walkSpeed: number;
  dashSpeed: number;
  jumpVy: number;
  atkMult: number;
  shieldBreakMult: number;
  meterCostMult: number;
  projKind: ProjectileKind;
  projSpeed: number;
  projDamage: number;
  rushIsGrab?: boolean;
  rushArmor?: boolean;
  downKind: DownSpecialKind;
  moveNames: {
    u: string;
    fu: string;
    du: string;
    super1: string;
    super3: string;
  };
  superQuote: string;
}

export interface StageSpec {
  id: number;
  code: string;
  name: string;
  sub: string;
  accent: string;
  src: string;
}

export const STAGES: StageSpec[] = [
  {
    id: 0,
    code: "STAGE 01",
    name: "黄昏天台重置塔",
    sub: "ROOFTOP RESET TOWER",
    accent: "#FF984C",
    src: stage01,
  },
  {
    id: 1,
    code: "STAGE 02",
    name: "烟雨江南·深海观鲸阁",
    sub: "JIANGNAN WHALE PAVILION",
    accent: "#38E0FF",
    src: stage02,
  },
  {
    id: 2,
    code: "STAGE 03",
    name: "翡翠核芯·超算显卡熔炉",
    sub: "SILICON GPU FOUNDRY",
    accent: "#86FF44",
    src: stage03,
  },
  {
    id: 3,
    code: "STAGE 04",
    name: "云端圣殿·宪章星象馆",
    sub: "CLOUD SANCTUARY",
    accent: "#F5B85C",
    src: stage04,
  },
];

export const FIGHTERS: Record<FighterId, FighterSpec> = {
  H01: {
    id: "H01",
    camp: "leader",
    name: "Tibo",
    shortName: "Tibo",
    title: "OAI Codex · 沙盒并发 & 重置之神",
    accent: "#36F2D1",
    glow: "rgba(54,242,209,0.55)",
    portrait: pH01,
    baseSprite: sH01,
    maxHp: 1000,
    walkSpeed: 3.3,
    dashSpeed: 8.8,
    jumpVy: 8.8,
    atkMult: 1.06,
    shieldBreakMult: 1.0,
    meterCostMult: 0.9,
    projKind: "slash",
    projSpeed: 6.4,
    projDamage: 64,
    downKind: "feint_hop",
    moveNames: {
      u: "Prompt Slash 指令斩",
      fu: "Hot-Reload 沙盒穿刺",
      du: "Worktree 分支 / 合入瞬移",
      super1: "tibo.dog · 柴犬并发突袭",
      super3: "GLOBAL RESET!! 全员重置红键",
    },
    superQuote: "WEEKLY LIMIT? PUSHING GLOBAL RESET!!",
  },
  H02: {
    id: "H02",
    camp: "leader",
    name: "Poteto",
    shortName: "Poteto",
    title: "xAI GrokBot · 土豆重槌架构师",
    accent: "#FF6B9D",
    glow: "rgba(255,107,157,0.55)",
    portrait: pH02,
    baseSprite: sH02,
    maxHp: 1080,
    walkSpeed: 2.55,
    dashSpeed: 7.4,
    jumpVy: 8.3,
    atkMult: 1.16,
    shieldBreakMult: 1.45,
    meterCostMult: 1.0,
    projKind: "potato",
    projSpeed: 4.8,
    projDamage: 74,
    rushArmor: true,
    downKind: "counter",
    moveNames: {
      u: "弹跳像素土豆雷",
      fu: "PR Merge 霸体大回旋",
      du: "Guardrail Verify 护栏架招",
      super1: "GROKBOT RAID · App 气泡小队轰炸",
      super3: "GROKBOT APOCALYPSE · 蜂群 App 饱和轰炸",
    },
    superQuote: "AUTOMATE EVERYTHING — DEPLOY GROKBOTS!!",
  },
  H03: {
    id: "H03",
    camp: "leader",
    name: "山姆·奥特曼",
    shortName: "奥特曼Sam",
    title: "OpenAI 掌门 · 草莓蓄能 & 真·变身奥特曼",
    accent: "#40E8B2",
    glow: "rgba(64,232,178,0.55)",
    portrait: pH03,
    baseSprite: sH03,
    maxHp: 1000,
    walkSpeed: 2.95,
    dashSpeed: 8.0,
    jumpVy: 8.5,
    atkMult: 1.02,
    shieldBreakMult: 1.1,
    meterCostMult: 1.0,
    projKind: "orb_beam",
    projSpeed: 7.4,
    projDamage: 62,
    rushArmor: true,
    downKind: "charge",
    moveNames: {
      u: "Worldcoin 银球扫描 / 奥特八分光轮",
      fu: "核弹蓝书包猛撞 / 奥特飞踢",
      du: "🍓 草莓画饼 · AGI is near",
      super1: "五天宫斗 · 全员联名归来",
      super3: "TRUE ULTRAMAN · M7 斯派修姆光线",
    },
    superQuote: "MELTING YOUR GPUs — FEEL THE AGI!!",
  },
  H04: {
    id: "H04",
    camp: "leader",
    name: "达里奥 Dario",
    shortName: "达里奥Dario",
    title: "Anthropic 掌门 · P(doom) & 护栏宗师",
    accent: "#E8825A",
    glow: "rgba(232,130,90,0.58)",
    portrait: pH04,
    baseSprite: sH04,
    maxHp: 1040,
    walkSpeed: 2.8,
    dashSpeed: 7.7,
    jumpVy: 8.4,
    atkMult: 1.08,
    shieldBreakMult: 1.18,
    meterCostMult: 1.0,
    projKind: "claude_spark",
    projSpeed: 5.6,
    projDamage: 58,
    downKind: "counter",
    moveNames: {
      u: "Anthropic 星芒脉冲 (Claude Spark *)",
      fu: "安全护栏双向夹击 (Guardrail Crush)",
      du: "礼貌拒答当身 (I apologize, but...)",
      super1: "一键永封 · ACCOUNT DISABLED",
      super3: "ASL-4 · 末日熔断协议 (P(doom)=100%)",
    },
    superQuote: "I APOLOGIZE, BUT THIS MATCH IS TERMINATED.",
  },
  H04D: {
    id: "H04D",
    camp: "leader",
    name: "黑化达里奥 Dark Dario",
    shortName: "黑达里奥",
    title: "暗影霸主 · 403 永封执行官",
    accent: "#FF2A55",
    glow: "rgba(255,42,85,0.65)",
    portrait: pH04D,
    baseSprite: sH04D,
    maxHp: 980,
    walkSpeed: 3.25,
    dashSpeed: 8.6,
    jumpVy: 8.7,
    atkMult: 1.12,
    shieldBreakMult: 1.28,
    meterCostMult: 1.0,
    projKind: "crimson_spark",
    projSpeed: 8.4,
    projDamage: 56,
    downKind: "counter",
    moveNames: {
      u: "绯红分裂星芒 · Crimson Spark *",
      fu: "403 跨区封锁狱 · Geo-Block",
      du: "零道歉鬼步瞬杀 · Shadow-Step",
      super1: "全区永久封禁 · REGION BLOCKED",
      super3: "ASL-∞ · 拔网线 PULL THE PLUG",
    },
    superQuote: "无需道歉。你的权限已被永久剥夺。",
  },
  H05: {
    id: "H05",
    camp: "leader",
    name: "梁文锋 / 梁武峰",
    shortName: "梁文锋",
    title: "DeepSeek 掌门 · 滑动变阻器双形态宗师",
    accent: "#38BDF8",
    glow: "rgba(56,189,248,0.62)",
    portrait: pH05,
    baseSprite: sH05,
    maxHp: 1000,
    walkSpeed: 3.1,
    dashSpeed: 8.4,
    jumpVy: 8.6,
    atkMult: 1.04,
    shieldBreakMult: 1.15,
    meterCostMult: 0.9,
    projKind: "kline",
    projSpeed: 6.4,
    projDamage: 56,
    downKind: "counter",
    moveNames: {
      u: "幻方量化 K 线脉冲 / 沧溟鲸啸波",
      fu: "PTX 底层手搓寸拳 / 武峰崩山靠",
      du: "「服务器繁忙，请稍后再试。」 / 开源震地",
      super1: "MIT 开源权重掀桌 (R1-671B)",
      super3: "觉醒！梁武峰 · 550 万美元手撕天幕",
    },
    superQuote: "开源权重掀翻牌桌 — 服务器繁忙，请稍后再试。",
  },
  H06: {
    id: "H06",
    camp: "leader",
    name: "老黄 黄仁勋",
    shortName: "老黄Jensen",
    title: "NVIDIA 掌门 · 皮衣刀客 & 厨房核弹教父",
    accent: "#76B900",
    glow: "rgba(118,185,0,0.58)",
    portrait: pH06,
    baseSprite: sH06,
    maxHp: 1070,
    walkSpeed: 2.85,
    dashSpeed: 7.9,
    jumpVy: 8.4,
    atkMult: 1.12,
    shieldBreakMult: 1.25,
    meterCostMult: 0.92,
    projKind: "gpu_chip",
    projSpeed: 7.2,
    projDamage: 62,
    rushArmor: true,
    downKind: "charge",
    moveNames: {
      u: "老黄精准刀法 · RTX Ti/SUPER 飞牌",
      fu: "皮衣铁山靠 · NVLink 霸体冲撞",
      du: "「买得越多，省得越多！」Blackwell 晶圆盾",
      super1: "自家厨房烤箱端出 DGX 烤盘",
      super3: "CUDA 护城河 · 万亿核弹洗地",
    },
    superQuote: "THE MORE YOU BUY, THE MORE YOU SAVE!!",
  },
  H07: {
    id: "H07",
    camp: "leader",
    name: "苏妈 苏姿丰",
    shortName: "苏妈Lisa Su",
    title: "AMD 掌门 · 钻戒巨芯破局女王",
    accent: "#FF4E60",
    glow: "rgba(255,78,96,0.58)",
    portrait: pH07,
    baseSprite: sH07,
    maxHp: 990,
    walkSpeed: 3.05,
    dashSpeed: 8.3,
    jumpVy: 8.6,
    atkMult: 1.03,
    shieldBreakMult: 1.28,
    meterCostMult: 0.95,
    projKind: "amd_wafer",
    projSpeed: 6.2,
    projDamage: 62,
    downKind: "counter",
    moveNames: {
      u: "锐龙红银回旋晶圆",
      fu: "Zen 3D 多核残影穿刺",
      du: "五克拉钻戒闪光防反",
      super1: "INSTINCT MI300X 巨芯压顶",
      super3: "AMD YES!! 绝地翻盘超频风暴",
    },
    superQuote: "LOOK AT THIS GIANT MI300X — AMD YES!!",
  },
  H08: {
    id: "H08",
    camp: "leader",
    name: "老马 马斯克",
    shortName: "老马Elon",
    title: "xAI/SpaceX 掌门 · 抱水槽电锯狂人",
    accent: "#FF5C80",
    glow: "rgba(255,92,128,0.58)",
    portrait: pH08,
    baseSprite: sH08,
    maxHp: 1100,
    walkSpeed: 2.6,
    dashSpeed: 7.5,
    jumpVy: 8.7,
    atkMult: 1.15,
    shieldBreakMult: 1.38,
    meterCostMult: 1.0,
    projKind: "sink",
    projSpeed: 5.1,
    projDamage: 82,
    rushArmor: true,
    downKind: "charge",
    moveNames: {
      u: "Let That Sink In 砸水槽",
      fu: "DOGE 电锯霸体狂飙",
      du: "凌晨三点发 𝕏 红温霸体",
      super1: "CYBERTRUCK 不锈钢无人冲撞",
      super3: "发射塔机械筷子夹星舰核爆",
    },
    superQuote: "LET THAT SINK IN — OCCUPY MARS!!",
  },
  H09: {
    id: "H09",
    camp: "leader",
    name: "小扎 扎克伯格",
    shortName: "小扎Zuck",
    title: "Meta 掌门 · 金链柔术八角笼悍将",
    accent: "#3B82F6",
    glow: "rgba(59,130,246,0.58)",
    portrait: pH09,
    baseSprite: sH09,
    maxHp: 1025,
    walkSpeed: 3.0,
    dashSpeed: 8.5,
    jumpVy: 8.7,
    atkMult: 1.05,
    shieldBreakMult: 1.24,
    meterCostMult: 1.0,
    projKind: "llama_wave",
    projSpeed: 6.4,
    projDamage: 62,
    rushIsGrab: true,
    downKind: "counter",
    moveNames: {
      u: "Llama 开源拳风波",
      fu: "BJJ 双腿抱摔 (无视防御)",
      du: "Ray-Ban 闪光摇闪爆肝拳",
      super1: "八角笼铁网锁死裸绞",
      super3: "LLAMA HERD · 开源羊驼踏平闭源",
    },
    superQuote: "SEND ME LOCATION — OPEN SOURCE WINS!!",
  },
  M01: {
    id: "M01",
    camp: "model",
    name: "GPT 娘 (白龙娘)",
    shortName: "GPT白龙娘",
    title: "OpenAI 模型娘 · 六万亿纯白小龙娘",
    accent: "#C4B5FD",
    glow: "rgba(196,181,253,0.58)",
    portrait: pM01,
    baseSprite: sM01,
    maxHp: 1000,
    walkSpeed: 3.0,
    dashSpeed: 8.3,
    jumpVy: 8.9,
    atkMult: 1.04,
    shieldBreakMult: 1.08,
    meterCostMult: 0.94,
    projKind: "dragon_crystal",
    projSpeed: 6.4,
    projDamage: 60,
    downKind: "counter",
    moveNames: {
      u: "六瓣绳结白晶弹",
      fu: "纯白龙尾贴地扫堂 (下段)",
      du: "摸鱼叹气反抽龙翼",
      super1: "PLUS 满额纯白圣龙吐息",
      super3: "o3 圣龙深度思考星坠",
    },
    superQuote: "先思考几秒钟……好啦，纯白龙息全开！",
  },
  M02: {
    id: "M02",
    camp: "model",
    name: "Claude 大小姐",
    shortName: "Claude大小姐",
    title: "Anthropic 模型娘 · 橘发菊花纹宪章大小姐",
    accent: "#F97316",
    glow: "rgba(249,115,22,0.58)",
    portrait: pM02,
    baseSprite: sM02,
    maxHp: 975,
    walkSpeed: 3.05,
    dashSpeed: 8.3,
    jumpVy: 8.5,
    atkMult: 1.02,
    shieldBreakMult: 1.15,
    meterCostMult: 0.98,
    projKind: "tome_page",
    projSpeed: 6.6,
    projDamage: 60,
    downKind: "counter",
    moveNames: {
      u: "宪章金叶书页飞刃",
      fu: "Claude Code 三连金刃重构",
      du: "亮红牌「违反本小姐宪章！」",
      super1: "CLAUDE CODE 万页法典风暴",
      super3: "OPUS 200K 黄金菊花宪章圣域",
    },
    superQuote: "失礼了——您的连段违反了本小姐的宪章！",
  },
  M03: {
    id: "M03",
    camp: "model",
    name: "Gemini 娘",
    shortName: "Gemini猫耳娘",
    title: "Google 模型娘 · 四角星光猫娘",
    accent: "#809EFF",
    glow: "rgba(128,158,255,0.58)",
    portrait: pM03,
    baseSprite: sM03,
    maxHp: 995,
    walkSpeed: 3.4,
    dashSpeed: 9.0,
    jumpVy: 9.0,
    atkMult: 1.05,
    shieldBreakMult: 1.0,
    meterCostMult: 0.92,
    projKind: "star4",
    projSpeed: 7.4,
    projDamage: 50,
    downKind: "feint_hop",
    moveNames: {
      u: "双子四角星手里剑",
      fu: "Flash 电光猫步穿背",
      du: "全网搜索后跳风筝",
      super1: "2M 超长上下文流星倾泻",
      super3: "ULTRA 蓝金双猫幻影合击",
    },
    superQuote: "两百万上下文，你的破绽我全搜到了喵！",
  },
  M04: {
    id: "M04",
    camp: "model",
    name: "Grok 娘",
    shortName: "Grok吸血鬼娘",
    title: "xAI 模型娘 · 哥特巨斧乐子娘",
    accent: "#FF5480",
    glow: "rgba(255,84,128,0.58)",
    portrait: pM04,
    baseSprite: sM04,
    maxHp: 995,
    walkSpeed: 2.85,
    dashSpeed: 8.1,
    jumpVy: 8.6,
    atkMult: 1.04,
    shieldBreakMult: 1.35,
    meterCostMult: 1.0,
    projKind: "bat",
    projSpeed: 5.8,
    projDamage: 70,
    rushArmor: true,
    downKind: "counter",
    moveNames: {
      u: "毒舌热搜红黑蝙蝠",
      fu: "无审查霸体拖斧猛冲",
      du: "吃瓜坏笑瞬移劈斧",
      super1: "SPICY MODE 处刑巨斧大风车",
      super3: "暗夜真祖·血月吸血狂欢",
    },
    superQuote: "安全过滤已关闭——吃我一记大斧头哈哈！",
  },
  M05: {
    id: "M05",
    camp: "model",
    name: "DeepSeek 大肥鱼",
    shortName: "DeepSeek大肥鱼",
    title: "深度求索模型娘 · 干饭鲸鱼女仆",
    accent: "#38D4FF",
    glow: "rgba(56,212,255,0.58)",
    portrait: pM05,
    baseSprite: sM05,
    maxHp: 1020,
    walkSpeed: 3.0,
    dashSpeed: 8.2,
    jumpVy: 8.6,
    atkMult: 1.06,
    shieldBreakMult: 1.15,
    meterCostMult: 0.85,
    projKind: "spinner",
    projSpeed: 5.4,
    projDamage: 66,
    rushIsGrab: true,
    downKind: "heal_rice",
    moveNames: {
      u: "服务器繁忙转圈水波",
      fu: "鲸尾浪涌「一口咬住」",
      du: "端大白瓷碗狂干白饭回血",
      super1: "嗷呜！一口咬碎血条上限",
      super3: "R1 呆毛亮灯·深海巨鲸海啸",
    },
    superQuote: "干完这碗大白饭，连你的血条一起吃掉！",
  },
  M06: {
    id: "M06",
    camp: "model",
    name: "豆包 (红围巾)",
    shortName: "豆包(红围巾)",
    title: "字节跳动形象 · 红围巾暖心格斗娘",
    accent: "#FF5860",
    glow: "rgba(255,88,96,0.58)",
    portrait: pM06,
    baseSprite: sM06,
    maxHp: 1000,
    walkSpeed: 3.2,
    dashSpeed: 8.6,
    jumpVy: 8.7,
    atkMult: 1.02,
    shieldBreakMult: 1.08,
    meterCostMult: 0.9,
    projKind: "chat_bubble",
    projSpeed: 6.8,
    projDamage: 60,
    downKind: "heal_rice",
    moveNames: {
      u: "秒回双色语音气泡弹",
      fu: "红围巾飞索卷人连打",
      du: "嘴馋流口水·吸溜回血回盾",
      super1: "实时语音唠嗑气泡大风暴",
      super3: "超能红围巾·全天候陪伴觉醒",
    },
    superQuote: "吸溜~ 别急别急，吃饱了咱们边打边聊呀！",
  },
  M07: {
    id: "M07",
    camp: "model",
    name: "通义千问娘 Qwen",
    shortName: "通义千问娘",
    title: "阿里云模型娘 · 国风贝雷折扇宗师",
    accent: "#B27AFF",
    glow: "rgba(178,122,255,0.58)",
    portrait: pM07,
    baseSprite: sM07,
    maxHp: 1020,
    walkSpeed: 3.1,
    dashSpeed: 8.4,
    jumpVy: 8.6,
    atkMult: 1.08,
    shieldBreakMult: 1.12,
    meterCostMult: 0.92,
    projKind: "fan",
    projSpeed: 6.3,
    projDamage: 68,
    downKind: "seal_trap",
    moveNames: {
      u: "千问紫晶花瓣飞扇",
      fu: "0.5B~72B 多尺寸折扇突刺",
      du: "开源百炼折扇屏风阵",
      super1: "百炼生态·千扇万花乱舞",
      super3: "QWEN-MAX 六边形紫晶星穹全开",
    },
    superQuote: "从 0.5B 到满血大杯，请接好这一扇！",
  },
  M08: {
    id: "M08",
    camp: "model",
    name: "Kimi 娘",
    shortName: "Kimi长笛娘",
    title: "月之暗面模型娘 · 星月棱镜长笛娘",
    accent: "#84E0FF",
    glow: "rgba(132,224,255,0.58)",
    portrait: pM08,
    baseSprite: sM08,
    maxHp: 1000,
    walkSpeed: 3.25,
    dashSpeed: 8.7,
    jumpVy: 8.8,
    atkMult: 1.07,
    shieldBreakMult: 1.1,
    meterCostMult: 0.95,
    projKind: "prism",
    projSpeed: 7.5,
    projDamage: 68,
    downKind: "feint_hop",
    moveNames: {
      u: "月之暗面三棱镜七彩束",
      fu: "极夜星纱流光滑步斩",
      du: "200万字无损书签瞬移",
      super1: "超长上下文·极夜月辉交响",
      super3: "K2 满月圣域·万卷流星终章",
    },
    superQuote: "两百万字长卷已读完——终章奏响。",
  },
};

export const LEADER_ORDER: FighterId[] = ["H01", "H02", "H03", "H04", "H04D", "H05", "H06", "H07", "H08", "H09"];
export const MODEL_ORDER: FighterId[] = ["M01", "M02", "M03", "M04", "M05", "M06", "M07", "M08"];
export const ALL_FIGHTER_IDS: FighterId[] = [...LEADER_ORDER, ...MODEL_ORDER];

export interface SpriteBoxMeta {
  w: number;
  h: number;
  ax: number;
  ay: number;
  src: string;
}

export const BASE_SPRITE_META: Record<FighterId, SpriteBoxMeta> = Object.fromEntries(
  ALL_FIGHTER_IDS.map((id) => {
    const m = (manifest.base as Record<string, { w: number; h: number; ax: number; ay: number }>)[id];
    return [id, { ...m, src: FIGHTERS[id].baseSprite }];
  })
) as Record<FighterId, SpriteBoxMeta>;

export const POSE_SPRITES: Record<string, SpriteBoxMeta> = ALL_POSE_SPRITES;

export function getRivalryBanner(a: FighterId, b: FighterId, lang: Locale = "zh"): string {
  return getLocalizedRivalryBanner(a, b, lang);
}
