# 拾光圣诞树 · 手势照片相册

**[打开在线体验](https://gicp.fun/s/6alykn/)**　手机和电脑都可以用浏览器访问　<https://gicp.fun/s/6alykn/>

把照片挂在 3D 粒子圣诞树上。右手张成 L 形，第一张照片就会飞到眼前。合拢手指收起照片，再张开看下一张。也可以用手指拖动树，直接点开一颗照片球。

本项目基于 [Iris-change 的拾光圣诞](https://github.com/Iris-change/shiguang-christmas-tree)，新增了手部关节点跟踪、按顺序翻图、拍掌烟花、触屏相册和录屏开场。在线版包含开场影片，源码默认直接进入互动树。

## 放入自己的照片

1. 打开体验链接。电脑端可先点「进入圣诞树换照片」，手机端可跳过开场。
2. 点「放入我的照片」，一次最多展示 **21 张**。支持 JPG、PNG 和 WebP，每张不超过 25 MB。
3. 打开「管理照片」可以替换单张、移除照片、调整顺序或更换整组。

照片只在当前页面处理，刷新后需要重新选择。分享链接不会附带你的照片，其他设备可以自行选图。

## 操作方式

| 操作 | 效果 |
| --- | --- |
| 圣诞树形态下，右手拇指和食指张成 L 形，其余三指收起 | 从第一张开始看。保持张开就停留，合拢收起，再张开切到下一张 |
| 其他形态下，右手张成 L 形 | 食指指向照片球，亮起金圈后捏合放大，松开归位 |
| 双掌慢慢拉开，再合十停留 | 展开星云，再聚回圣诞树 |
| 双手比心或快速拍掌 | 聚成爱心或触发烟花 |
| 单指拖动、双指捏合、轻点照片 | 旋转、缩放、查看大图 |
| 鼠标拖动、滚轮、方向键 | 旋转、缩放、在大图中翻页 |

手势需要浏览器允许摄像头访问。让手腕和指尖完整入画，小窗会标出每只手的 21 个关节点。如果左右手相反，在设置里交换左右手标签。没有摄像头也能使用触控和鼠标。

建议用支持 WebGL 2 的新版系统浏览器打开。内置浏览器如果无法启用摄像头，可以复制链接到系统浏览器。手势功能还需要 HTTPS 或本机回环地址，以及支持 WebAssembly 和 DecompressionStream 的浏览器。

## 在本地运行

安装 Node.js 20 或更新版本，在终端中运行以下命令。

```sh
git clone https://github.com/dinosaur144/dino-christmas-tree.git
cd dino-christmas-tree
npm ci
npm run build
npm test
npm start
```

打开 [本地预览](http://127.0.0.1:5173/)。修改源码或替换影片后重新构建并重启预览。部署时将 `dist/` 内的网页、四个 `.bin` 文件和可选的影片放在同一目录，保留文件名。请使用静态服务器访问。

首次构建会下载并校验下面的文件。如果开发机无法连接下载地址，可在能访问的设备上下载，按表中路径放入项目后重新构建。浏览器运行时从网页所在目录加载手势模型，无需访问这些下载地址。

| 构建依赖 | 本地缓存路径 |
| --- | --- |
| [拾光圣诞 · 固定版本 ZIP](https://codeload.github.com/Iris-change/shiguang-christmas-tree/zip/971f7b0112e8d4a0bf1e6cf2d9a35cb3014bbf72) | `.cache/upstream.zip` |
| [MediaPipe Hand Landmarker 模型](https://storage.googleapis.com/mediapipe-models/hand_landmarker/hand_landmarker/float16/1/hand_landmarker.task) | `.cache/hand_landmarker.task` |

## 加入开场并录屏

把你有权使用的影片放到 `inputs/winter.mp4`，再执行 `npm run build`。转场按 **16∶9、约 18 秒** 的影片设计，末尾以居中的圣诞树收镜。使用其他长度或构图时，请调整 [src/fusion.js](src/fusion.js) 中的 `syncShot`。

电脑端进入准备页后先允许摄像头，等手势就绪。选好照片后按 **F** 进入全屏待录，开始录屏再按 **空格** 播放开场。**M** 切换声音，**Esc** 退出待录。开场结束后，已授权的手势自动恢复，保留摄像头小窗。是否记住授权由浏览器决定。

## 源码与许可

- [src/joints.js](src/joints.js) 负责关节点平滑和左右手匹配，[src/gestures.js](src/gestures.js) 负责手势判定和翻图顺序，[src/fusion.js](src/fusion.js) 负责相册、触屏布局和开场衔接。
- [build.mjs](build.mjs) 按固定版本装配上游引擎和界面控件。更新上游时，需要一起核对文件校验值、引擎接入位置和控件行号。
- 本仓库新增代码采用 [MIT 许可证](LICENSE)，使用时请保留版权和许可声明。页面上的「免费分享，禁止倒卖」是演示作品的分享提示，不改变新增代码的 MIT 授权。
- 原粒子场景和基础交互来自 [Iris-change/shiguang-christmas-tree](https://github.com/Iris-change/shiguang-christmas-tree/tree/971f7b0112e8d4a0bf1e6cf2d9a35cb3014bbf72)。该版本未附明确的开源许可证。上游代码、[Three.js](https://github.com/mrdoob/three.js)、[MediaPipe](https://github.com/google-ai-edge/mediapipe) 及模型分别遵循各自的授权条件。
- 在线演示的开场来自《鎏金星河 · 圣夜织梦》，配乐为 Snigellin 的《Sakura Tears》。影片和音乐未收录在仓库中。分发或商用完整作品前，请分别确认上游代码和素材授权。
