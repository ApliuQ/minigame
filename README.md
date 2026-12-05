# 口袋游乐场

面向单手触屏的竖屏 HTML5 Canvas 休闲小游戏。空闲几分钟，来一局。

## 游戏列表

| 游戏 | 一句话简介 | 本地打开 |
| --- | --- | --- |
| 喵铺三消 | 在猫咪点心铺里，从成摞的手绘瓷牌中找出三张同款。 | [游戏入口](games/cat-tile/index.html) |
| 星球合成 | 驾驶星际采集船，从小小陨石一路合成到黑洞。 | [游戏入口](games/star-merge/index.html) |

克隆或下载仓库后，双击 [大厅 `index.html`](index.html) 或上表的游戏 HTML，无须安装依赖。在线访问可用同一静态目录：仓库启用 GitHub Pages 后，从 Pages 站点首页进入大厅，或打开站点下的 `games/cat-tile/`、`games/star-merge/`。当前不依赖已部署站点。

### 喵铺三消

点选没被遮挡的牌，凑齐三个相同图案会自动消除；凑不成套而占满七格就会失败。用撤回、三张暂存或可解洗牌补救，每种道具可额外模拟观看一次广告补充。20 关从单层教学逐步扩展到多层堆叠，另外有每日固定盘面和无尽挑战。连消得分、粒子、合成音效和每关星级都有反馈，进度保存于当前浏览器。

| 实测：第 3 关叠牌与收集槽 | 实测：第 3 关三星结算 |
| --- | --- |
| <img src="docs/screenshots/cat-tile-stacked.png" width="260" alt="第 3 关进行中，压暗的牌被挡住，槽里已有两张同款瓷牌"> | <img src="docs/screenshots/cat-tile-result.png" width="260" alt="第 3 关清空全部瓷牌后获得三星结算"> |

### 星球合成

横向拖动瞄准，松手投放；也可以直接点舱内的位置。两颗同种天体相撞自动升级，连续合成提高倍率。从陨石到黑洞有 11 种手绘天体，合成过的天体会解锁图鉴。舱内天体持续两秒越过警戒线就结算。消除一颗和摇晃舱室可各补给一次模拟广告；最高分保存在本机，分享为离线占位。

| 实测：合成地球并触发两连 | 实测：越过警戒线后结算 |
| --- | --- |
| <img src="docs/screenshots/star-merge-flight.png" width="260" alt="采集舱中完成地球合成，显示瞄准线、下一颗月球以及两连冲击波"> | <img src="docs/screenshots/star-merge-result.png" width="260" alt="天体越过警戒线超时，结算显示 421 分和再玩、分享入口"> |

## 开发

- [`games/`](games/README.md)：每款游戏独立放在 `games/<id>/`，运行时不需要依赖、服务器或打包。
- [开发方法论](docs/方法论.md) · [微信 / 小红书平台适配](docs/平台适配.md)。
- `npm test`：验证大厅、逐关求解、刚体碰撞与长时间堆叠，以及浏览器真实触控、存档和道具。

## 本地冒烟

使用 Node.js 22+；Playwright 仅是测试依赖，不进入游戏。

```sh
npm ci
npx playwright install chromium
npm test
```

已有兼容 Chromium 时，可设置 `CHROMIUM_PATH` 指向浏览器可执行文件，跳过浏览器下载。

Windows 工作机若 Git Bash 的 `npm` 启动器不能运行，直接用同一 Node 安装里的 npm CLI：

```sh
node24=/c/hostedtoolcache/node/24.22.2/x64
"$node24/node.exe" "$node24/node_modules/npm/bin/npm-cli.js" ci
CHROMIUM_PATH='C:/devin/chrome/chrome-win64/chrome.exe' "$node24/node.exe" --test 'tests/*.test.mjs'
```

设置 `CAT_TILE_SCREENSHOTS=docs/screenshots` 或 `STAR_MERGE_SCREENSHOTS=docs/screenshots` 后运行对应浏览器测试可重拍实测图。
