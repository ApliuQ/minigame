# 新增竖屏游戏

1. 用小写字母、数字和连字符建立 `games/<id>/`。提供 `index.html` 与至少一个本地 JS 文件（如 `game.js`），并按[方法论](../docs/方法论.md)记录设计。用相对路径和普通 `<script defer src="./game.js"></script>`，不用必须经服务器加载的 ES 模块、`fetch` 或外链依赖。直接打开游戏页也应可玩。
2. 游戏主交互区用 Canvas 2D，竖屏布局按可用视口等比缩放；输入坐标转成逻辑坐标，考虑 DPR、`touch-action: none`、拖出边界和取消事件。至少支持触控和鼠标。
3. 在根目录 `index.html` 的 `#games` 列表加入入口：`<li><a href="./games/<id>/index.html">游戏名<span>一句话玩法</span></a></li>`。提交前运行 `npm test`。

## 冒烟测试契约

- 主 Canvas 初始标记 `data-game-state="ready"`；只有页面就绪时才进入 `ready`。真正进入可玩状态后，游戏入口代码将其设为 `playing`。不要因测试模式自行设置状态。
- Canvas 的 `data-smoke-input` 为 `tap` 或 `drag`，约定用一条真实手势从待机进入可玩状态。缺省使用 `tap`。
- 可在 Canvas 上指定 `data-smoke-from="0.5,0.5"`，以及拖拽用的 `data-smoke-to="0.8,0.5"`；坐标是相对 Canvas CSS 盒子的 0–1 比例。默认点击中心，默认拖拽从中心向右。
- 冒烟只检验启动、首个输入与脚本错误；结算、重开和设备操作仍按 QA 清单验收。
