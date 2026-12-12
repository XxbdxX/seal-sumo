# Seal Sumo
在浏览器打开 ../outputs/Seal Sumo.html 即可离线体验固定视角单只海豹的互动原型。需要 WebGL 2。上一版另存为 v1.html。

## 翻滚与弹跳
按 R 翻滚，按住 A、D 或左右方向键再按 R 选方向。靠近边缘时自动向内翻滚。轻按空格小跳，按住蓄力后松开大跳。locomotion.mjs 依据身体轮廓、姿势与速度计算支撑高度、接触面积和弹簧回弹。翻滚采用预设角速度曲线，接触和压缩实时计算。运行 node tests.mjs 检查翻滚路线、接触顺序和弹跳。旧版保存在 sumo-v2/。

## 修改
本目录保留游戏源码与构建素材。seal.mjs 描述海豹几何体和鳍关节，plush.js 绘制绒毛，ice.js 负责浮冰与海湾，game.js 处理动画与交互，audio.js 按动作播放声音，actions.js 和 base.html 负责界面。harbor.jpg 是生成的远景，标志以 SVG 内嵌到 HTML。运行 npm ci 安装 Three.js。构建脚本会优先查找 PATH 中的 esbuild，在这台电脑上也可以使用已有的本机版本。

在本目录运行 python3 build.py 重新打包单文件网页。运行 node glb.mjs 导出可导入 Blender 的基础 GLB，包含几何与基础材质。实时毛发和互动动画仅在网页中运行。

## 原创合成音效
使用 Python、NumPy 和 SciPy 运行 foley.py 可以重新生成 sounds.json，调整音效之后执行 python3 build.py。sounds.json 已包含全部音效，日常构建不需要安装这些 Python 库。

## 上一版离线渲染
backup/ 包含前一版的模型与网页代码。此前的离线试渲染使用 Mitsuba 和独立材质，画面效果与实时版有区别。
