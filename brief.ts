import { brief } from "raea/brief";

export default brief({
  title: "硅基大乱斗 · AI ALL-STARS",
  logline:
    "纯正 1v1 零搓招 16-bit 街头像素全明星格斗游戏：集结 9 位家喻户晓的 AI 圈真人掌门与极客（Tibo、Poteto、奥特曼、达里奥、蓝西装梁文锋、皮衣老黄、AMD苏妈、抱水槽老马、金链格斗小扎）与 8 位顶流模型娘（GPT白龙娘、Claude大小姐、Gemini猫耳娘、Grok吸血鬼娘、DeepSeek大肥鱼、官方红围巾豆包、通义千问娘、Kimi长笛娘），共 17 位独立主战角色展开硬核宿命对决！",
  audience: "喜欢《死神vs火影》《街霸6》像素格斗、熟悉全球 AI 大佬宿敌名梗与主流大模型形象的玩家",
  believe:
    "砍掉繁琐冗余与冷门凑数，把最出圈的 9 位科技掌门宿敌与 8 位顶流模型娘做成招招带梗、手感炸裂的纯 1v1 街机立回，才是最纯粹爽快的 AI 全明星格斗。",
  mode: ["play"],
  sound:
    "132–144 BPM 90s 街机 FM 合成器 + 芯片摇滚分场景原声，搭配 useGameEvents 实时帧同步打击、精准格挡、瞬步、429 破防警报与超杀冻结音效，响度 -14 LUFS。",
  look:
    "对齐《Tibo vs Poteto》3.4 头身街头 16-bit 动作街机像素美学（原生 640×360 3× 近邻放大至 1920×1080）：统一 1px 深紫黑描边 #160E20；保留 Tibo 暗紫连帽衫原版与 Poteto 针织毛衣橡木槌原版；梁文锋采用经典蓝西装白衬衫形象，豆包采用官方红围巾短发少女形象，真人与模型娘彻底独立绝不混搭。",
  notDoing: [
    "不搞场外召唤援护系统（专注纯粹扎实的 1v1 单挑立回）",
    "不塞入知名度低或冷门凑数角色（聚焦 9 真人 + 8 模型娘共 17 位核心全明星）",
    "严禁把真人掌门与模型娘缝合成同一角色，严禁篡改已定稿的 Tibo 与 Poteto 原版像素",
    "不允许在全套 17 人设定图敲定前提前编写正式游戏代码",
  ],
  deliver: [
    {
      name: "ai-all-stars",
      specs: ["playable 1v1 2D fighting game", "1920x1080", "60 fps", "17 main fighters (9 Tech Leaders + 8 Model Girls)"],
    },
  ],
});
