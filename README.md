# 口袋游乐场

面向单手触屏的竖屏 HTML5 Canvas 休闲小游戏。当前只有大厅和开发骨架，尚无可玩作品。

- `index.html` / `lobby.css`：大厅，双击 HTML 即可打开。
- [`games/`](games/README.md)：每款游戏独立放在 `games/<id>/`，运行时不需要依赖、服务器或打包。
- [开发方法论](docs/方法论.md) · [微信 / 小红书平台适配](docs/平台适配.md)。
- `npm test`：在竖屏 Chromium 打开本地大厅及各游戏，核对大厅入口、控制台错误和实际输入能否开局。空仓库时用内部 Canvas 夹具检验点击和拖拽，不显示在大厅。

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
CHROMIUM_PATH='C:/devin/chrome/chrome-win64/chrome.exe' "$node24/node.exe" --test tests/smoke.test.mjs
```
