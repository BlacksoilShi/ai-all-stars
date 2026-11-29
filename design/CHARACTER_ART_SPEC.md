# AI ALL-STARS · 统一角色美术规格（Unified Character Art Spec）

以第一组双标杆 **`H01` Tibo** 与 **`H02` Poteto** 为全明星统一美术基准，严禁出现“真人大头写实 KOF 比例（4.5–5.5 头身）”与“街机 Q 版 3 头身”混杂。

## 1. 战斗像素精灵（Battle Sprites）
- **标准站姿高度**：`114 px`（常规角色允许 `112–116 px` 合理体型差；奥特曼等变身/重装甲形态 `118–120 px`）。
- **严格头身比**：**`2.9–3.2` 头身（Q版硬核街机比例）**，风格参考 *River City Girls / Pocket Fighter / Metal Slug* 与 `H01_idle1` / `H02_idle1`：
  - 头部高度（含头发至下巴）约 `36–40 px`，占总身高的 **约 1/3（32%–35%）**；
  - 躯干紧凑扎实、双脚跨步接地、手掌与鞋履厚实有像素块感；
  - 严禁画成瘦长写实成人比例（头部仅占 1/5 的细长腿身材一律打回）。
- **描边与着色**：`1–2 px` 深紫黑外描边（`#1A0F1E`），鲜亮 3 阶街机赛璐璐明暗块面，禁油画糊边、禁抗锯齿虚化。
- **底座与导出**：零地面投影，所有着地动作强制 `ay = h - 1` 对齐脚底红线，战斗界面统一以 `S = 3`（`640×360 → 1920×1080`）整数倍最近邻放大显示。

## 2. 血条 HUD 头像（`96×96` Portraits）
- **独立精绘大头框**：严禁从战斗动作里硬裁；必须对齐 [H01.png](file:///Volumes/workspace/ai/reae/studio/projects/ai-all-stars/assets/portraits/H01.png) 与 [H02.png](file:///Volumes/workspace/ai/reae/studio/projects/ai-all-stars/assets/portraits/H02.png) 的 Q 版街机夸张漫画神态与粗像素描边。
- **高饱和斜纹底**：采用角色专属高亮斜向速度条纹背景（`H01` 青蓝、`H02` 粉红、`H03` OpenAI 青绿 `#10A37F`、`H04` Anthropic 陶土橙 `#D97757`），拒绝暗沉背景。

## 3. 超杀特写（`640×176` Super Cut-In）
- **街机动画像素风**：对齐 [cutin_H01.png](file:///Volumes/workspace/ai/reae/studio/projects/ai-all-stars/assets/vfx/cutin_H01.png) 与 [cutin_H02.png](file:///Volumes/workspace/ai/reae/studio/projects/ai-all-stars/assets/vfx/cutin_H02.png) 的粗描边、大眼明暗色块与高速横向速度线（`#0B0F1A` 深色底 + 主题亮色冲击线），严禁写实美漫风格。

## 4. 强制验收门槛（Lineup Gate）
- 每组角色烘焙进 `assets/` 之前，必须与 **`H01_idle1.png`** 和 **`H02_idle1.png`** 在**同一地面基准线**上并排拼接做 `3×` 实拍比对（含地面 `0px`、下巴参考线 `76px`、头顶参考线 `114px`），确认头身比、画风和辨识度完全统一后才允许写入生产资源并重渲录像。
- **真人参考图铁律（Real-Photo Rule）**：重绘任何真实人物角色前，必须先抓取并查看真人照片实拍参考（发际线/脸颊轮廓/是否戴招牌眼镜/代表性穿搭），禁止靠脑补特征提示词盲画导致脸盲。

## 5. 动作帧硬性标准（Zero Synthetic Warping / Gold-Standard 12-Pose Rule）
- **严禁用 `synthesize_poses_from_base()` 的单帧倾斜/拉伸/压扁来充当正式动作**（该脚本逻辑会造成鼓肚、断腿、立姿横躺成僵直 K.O. 且浮球悬空）。
- 所有重绘角色必须对齐 `H01` Tibo 与 `H02` Poteto 标准，实绘全套 **12 帧街机格斗动作**（按两张 `2×3` 六格大间距平铺原画生成并精细分拣）：
  - **移动与防守组**：`walk1`（迈步前冲）、`walk2`（反向换步）、`crouch`（实打实压低膝盖下蹲）、`jump`（屈膝滞空跃起）、`block`（双臂交叉护胸头架防）、`hit`（仰头痛苦受击后仰）；
  - **进攻与胜负组**：`jab`（干脆直拳/掌击）、`heavy`（大跨步重击）、`sweep`（低姿扫腿）、`launch`（升龙上勾拳）、`ko`（真正平躺地面仰面昏迷，严禁旋转站立姿势）、`win`（专属胜利动作）。
- **零白边抠图铁律（Strict `#FF00FF` Chroma + Premultiplied Alpha + Dark Rim Gate）**：
  - 严禁再用浅灰/白底（`#E6E6EA`）出图——必须统一采用 **纯霓虹品红 `#FF00FF` 底色**（对齐 `tibo-main.png` / `poteto-main.png`）。
  - 缩图只允许使用 **Premultiplied Alpha（`scale_pixel_sprite`）**，并在输出前执行 `enforce_clean_dark_outline()` 清理任何泛白/泛粉半透明边并补齐 `#160E20` 深紫黑 1px 外描边；验收门槛强制要求外缘泛白像素比例接近 `0%`（远低于 `H01` 金标上限 `≤3%`）。



