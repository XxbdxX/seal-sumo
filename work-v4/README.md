# Seal Sumo · V4 3A Showcase（Antigravity 独立升级版）

> **目录隔离说明**：本目录 `work-v4/` 与输出文件 `../outputs/Seal Sumo - V4 3A.html`、`../outputs/Seal Sumo - V4 3A.glb` 均与原 GPT 版本的 `work/` 及 `../outputs/Seal Sumo.html` 完全物理隔离，方便双版本对比与后续交接。

## 相对 GPT 原版（`work/`）的核心升级

1. **海豹造型与尾巴重做（`seal.mjs`）**
   - 修正了原版臀部外八字两片分叉的割裂感，参考真实海豹科解剖（双后鳍 + 中心小短尾）与 Q 版美学，重做为 **水滴臀过渡 + 根部紧贴的倒心形/W形双后鳍尾扇（`tail-1`/`tail1`）+ 中间迷你小短尾（`tailNub`）**，统一挂载于 `tailRoot`。
   - 精修幼态五官比例（圆润额头、饱满麻薯脸颊、更大更润泽的琉璃眼），新增可动态追视指针/移动方向的 `gaze-1`/`gaze1` 眼球高光组与待机鼻子微抽。

2. **丝绒奶油毛发与多段果冻 Q 弹动力学（`plush.js`、`locomotion.mjs`）**
   - `plush.js` 增加毛发宏观分簇梳理（`clump` attribute），升级为适配 HDR 的**黄金时刻逆光次表面散射（SSS / Velvet Rim）+ 暖紫/暖蜜桃阴影**，去除灰暗噪点感。
   - `locomotion.mjs` 在完全兼容原有 360 轨迹与弹跳单测（`tests.mjs`）的前提下，新增底部→中躯→头顶三段耦合阻尼果冻波 `jiggle` 与左右晃动 `wiggle(v)`。
   - `floorShape` 软体接触通过 `floeMatrix / floeInvMatrix` 转换至浮冰局部空间计算，支持浮冰任意倾斜、沉浮时零穿模贴合。

3. **全 3D 极地日落海湾 + 立体大浮冰 + 物理互动水波（`ice.js`）**
   - 彻底移除 2D 静态背景图 `harbor.jpg`，构建全 3D 大气日落穹顶（瑞利/米氏散射 + 体积感晚霞云）、远景 3D 极地雪峰/冰川、中景漂浮小冰块群、3D 红白暖光灯塔与空中 3D 飘雪。
   - 主角浮冰重构为 **16 层垂直环带真 3D 冰山体**：厚积雪冠（带凹陷土俵环与冰晶微闪）+ 雕刻感水上冰崖与波浪侵蚀槽 + **宽阔深潜至 `y = -3.12` 的水下冰基**（Beer-Lambert 指数水深衰减 + 动态水下焦散光网）。
   - 海面采用高密度径向 3D 网格 + Gerstner 海浪 + **24 通道实时物理扩散波源队列**（`emitRipple` / `pulseShore`）+ 随浮冰吃水深度动态变化的有机水线碎泡沫带 + 3D 飞溅水花粒子。

4. **长焦微透视镜头 + 浮力刚体 + WebGL2 HDR 电影后处理（`game.js`、`post.js`）**
   - 升级为低 FOV（`~24.5°`）长焦微透视相机，叠加微弱镜头呼吸、柔和跟拍与重落地微震。
   - 主角浮冰接入浮力刚体弹簧（`floePhys`）：海豹走位引起浮冰倾斜，大跳落地/翻滚拍肚皮触发冰块沉浮并向海面发射环形扩散水波与水花。
   - 新增 `post.js`：原生 WebGL2 **4x MSAA HalfFloat HDR 缓冲 + 4 级 Dual-Kawase Bloom + ACES Filmic 色调映射 + 电影级柔色暗角**。
   - 重构极简磨砂玻璃 HUD（`base.html`、`actions.js`），支持快捷键 `H` 或点击相机图标切换无 UI 纯享模式。

## 构建、测试与交接命令

```bash
cd work-v4
node tests.mjs      # 运行 360 条翻滚轨迹与弹跳物理单测
node glb.mjs        # 导出 ../outputs/Seal Sumo - V4 3A.glb
python3 build.py    # 打包零依赖单文件 ../outputs/Seal Sumo - V4 3A.html
```

## 给后续接手者（如 GPT 开发双豹相扑大战）的接口提示
- 主角与浮冰均挂载于 `U.floeRig`（由 `floePhys` 驱动沉浮/倾角），浮冰水平缩放挂载于 `U.floe`。
- 如需扩展双海豹，建议将 `plush.js` 的单海豹 uniform（`floorShape`、`dent`、`wob`、`jiggle`、`blushPower`）实例工厂化，并将 `ice.js` 的海豹阴影 uniform 升级为 `spot[2]`、`foot[2]` 数组即可无缝支持双豹同台。
