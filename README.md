# 口袋游乐场

面向单手触屏的竖屏 HTML5 Canvas 休闲小游戏。空闲几分钟，来一局。

## 游戏列表

| 游戏 | 一句话简介 | 本地打开 |
| --- | --- | --- |
| 喵铺三消 | 在猫咪点心铺里，从成摞的手绘瓷牌中找出三张同款。 | [游戏入口](games/cat-tile/index.html) |
| 星球合成 | 驾驶星际采集船，从小小陨石一路合成到黑洞。 | [游戏入口](games/star-merge/index.html) |
| 萌兵割草 | 一指领着萌兵走位，搭配自动武器守住五分钟草甸。 | [游戏入口](games/tiny-survivor/index.html) |
| 拧螺丝大作战 | 拆掉层层木板和亚克力板，把彩钉装进同色三格盒。 | [游戏入口](games/screw-jam/index.html) |
| 黑洞大胃王 | 拖着黑洞吃遍街区，或和四位对手比谁吃得最大。 | [游戏入口](games/hole-city/index.html) |
| 方块爆爆乐 | 在八格棋盘上拼满行列，把彩色宝石寄出邮局。 | [游戏入口](games/block-blast/index.html) |
| 喵喵奶茶铺 | 给动物街坊摇奶茶，把忙完一天的收入投入小店。 | [游戏入口](games/tea-shop/index.html) |
| 蔬菜保卫战 | 在田埂布置蔬菜塔，别让害虫偷吃最后一篮菜。 | [游戏入口](games/veggie-defense/index.html) |
| 弹珠肉鸽 | 计算两段反弹，用弹珠和遗物连击清砖。 | [游戏入口](games/ball-rogue/index.html) |
| 云端叠叠高 | 踩准节奏叠积木，从云海叠到太空。 | [游戏入口](games/sky-stack/index.html) |
| 画线救狗狗 | 用一笔会下坠的墨线，帮狗狗挡住十秒蜂群。 | [游戏入口](games/save-doge/index.html) |
| 贪吃蛇大作战 | 吃光点、冲刺截击，争夺发光牧场的长度榜。 | [游戏入口](games/snake-io/index.html) |
| 深海钓鱼王 | 下钩躲鱼，收线上钩，再点击飞鱼换金币。 | [游戏入口](games/deep-fishing/index.html) |
| 甜点消消乐 | 交换甜点、组合特效，沿糖霜王国路线完成 40 关。 | [游戏入口](games/candy-match/index.html) |
| 合成小庄园 | 合成订单、攒星修复庄园，把旧花园变成街坊的聚会地。 | [游戏入口](games/merge-manor/index.html) |
| 节奏喵喵 | 跟着音乐点、按、划，把每一拍接成连击。 | [游戏入口](games/beat-cat/index.html) |
| 停车场大逃脱 | 短滑挪位、长滑驶出，等行人先过再送全场上路。 | [游戏入口](games/car-escape/index.html) |
| 喵喵酷跑 | 三车道跳栏、钻杆、跑上车顶，在日落车站甩开保安狗。 | [游戏入口](games/cat-runner/index.html) |

克隆或下载仓库后，双击 [大厅 `index.html`](index.html) 或上表的游戏 HTML，无须安装依赖。仓库启用 GitHub Pages 后，可从 Pages 站点首页进入大厅或直接打开上表的游戏路径。当前不依赖已部署站点。

大厅卡片展示实际游玩画面；点击截图或卡片文字即可进入游戏。

[<img src="docs/screenshots/lobby-mobile.png" width="240" alt="390 × 844 竖屏大厅：每行两张带实玩截图的游戏卡片">](docs/screenshots/lobby-mobile.png)

[查看桌面大厅截图](docs/screenshots/lobby-desktop.png)。

### 倍速与难度进阶

倍速缩短不需要操作的等待；不会跳过物理碰撞或更改过关所需的游戏内时间。新加的倍速开关随本局重开恢复 1×，暂停和切到后台时不会继续推进。下表数值由难度逻辑测试从关卡生成器、求解路线或固定输入模拟中得到；「／」分隔由早到晚的区段，「→」表示本轮调整前后。数值是分段难度指标，不表示相邻关卡都更难或真人失败率严格递增。

| 游戏 | 哪些阶段能加速 | 区段难度指标（从早到晚） |
| --- | --- | --- |
| 喵铺三消 | 不加速：选牌后立即可选下一手 | 每 5 关平均解法取牌数：19.20／36.00／51.00／72.60 |
| 星球合成 | 不加速：可在天体结算过程中瞄准下一投 | 第 1／6／11 阶天体占地面积约 452／6,940／35,299 平方逻辑像素；测试覆盖 11 阶 |
| 方块爆爆乐 | 不加速：消行不阻挡下一次放置 | 冒险每 6 关平均预置解法步数：3.00／6.67／8.00／15.00／17.67 |
| 拧螺丝大作战 | 1×／2×：拆卸、落板和装盒 | 每 5 工单平均螺丝数：9.00／17.40／26.40／34.20／42.60／50.40 |
| 蔬菜保卫战 | 保留 1×／2×：自动波次，可随时建塔 | 每 3 关平均预排敌人总生命值（不计治疗和分裂）：4,623／6,392／9,692／13,692／18,156 |
| 弹珠肉鸽 | 保留 1×／2×／4×：弹珠飞行 | 前 30 回合，每 5 回合平均新一排砖块生命值（固定种子、空盘）：18.00／35.40／48.40／67.20／93.00／113.00 |
| 黑洞大胃王 | 1×／2×：仅对战出局后的观战 | 经典各地图每秒所需收集目标百分点：0.54／0.56／0.57／0.59／0.61／0.63／0.64／0.66／0.68／0.70 |
| 喵喵奶茶铺 | 1×／2×：最后一位客人离开且没有制作中的餐品后 | 每 5 天平均订单数：9.60／10.40／13.00／14.60／16.00／17.40 |
| 萌兵割草 | 不加速：自动攻击时仍需走位和升级 | 各波前 10 秒模拟生成的普通敌人数：19／53／76／100／124 |
| 云端叠叠高 | 不加速：持续判断落块时机 | 固定种子每 25 层平均移动角速度：2.25／3.15／3.74／4.26／4.64 弧度/秒 |
| 画线救狗狗 | 1×／2×：抬手放下墨线后的蜂群防守 | 每 5 关平均全蜂群初始速度总和：1,222／1,490／1,785／2,092／2,412／2,769 |
| 贪吃蛇大作战 | 不加速：持续转向与冲刺；限时赛短暂复活后继续操作 | 无尽和限时赛，30／120／240 秒同一 AI 蛇未冲刺时的移速：104.26／104.26／104.26 → 104.26／109.86／121.06 |
| 深海钓鱼王 | 不加速：下钩和收线均可操控，出水后还能点击鱼获 | 5 个海域收线遇到的水母横向峰值移速：9／9／9／9／9 → 9／12／15／18／21 |
| 甜点消消乐 | 1×／2×：交换、掉落、连锁消除和过关奖励动画 | 每区 8 关，无道具自动玩家平均步数：9.63／9.88／12.38／14.13／12.38 → 9.63／9.88／12.38／14.13／17.50；40/40 通关 |
| 合成小庄园 | 不加速：体力按真实离线时间恢复，不是结算倒计时 | 每 5 处修复，从空棋盘算的平均基础原料数：9.20／40.00／166.40 |
| 节奏喵喵 | 不加速：谱面与音轨实时同步 | 轻拍／律动／狂热平均音符数：97／198.25／390；逐曲解锁门槛从统一 68 万 → 68／69.5／71／72.5／74／75.5／77 万分 |
| 停车场大逃脱 | 1×／2×：挪车、驶离和交通让行动画，不加速玩家思考时间 | 每街区 7 关的 BFS 平均最少步数：3.57／4.86／6.00／6.86／8.14／9.14 |
| 喵喵酷跑 | 不加速：跑动中持续变道、跳跃或下滑 | 进入速度上限前，每 450 米带内采样平均跑速：15.10／21.40／27.70 |

### 喵铺三消

点选没被遮挡的牌，凑齐三个相同图案会自动消除；凑不成套而占满七格就会失败。用撤回、三张暂存或可解洗牌补救，每种道具可额外模拟观看一次广告补充。20 关从单层教学逐步扩展到多层堆叠，另外有每日固定盘面和无尽挑战。连消得分、粒子、合成音效和每关星级都有反馈，进度保存于当前浏览器。

| 实测：第 3 关叠牌与收集槽 | 实测：第 3 关三星结算 |
| --- | --- |
| <img src="docs/screenshots/cat-tile-stacked.png" width="260" alt="第 3 关进行中，压暗的牌被挡住，槽里已有两张同款瓷牌"> | <img src="docs/screenshots/cat-tile-result.png" width="260" alt="第 3 关清空全部瓷牌后获得三星结算"> |

收集槽占用 5 格时会显示[危险提示](docs/screenshots/cat-tile-endless-danger.png)。无效的存档字段会被跳过，仍可正常[通关结算](docs/screenshots/cat-tile-recovered-save.png)。切后台不丢失已确认的[模拟补给](docs/screenshots/cat-tile-reward-resumed.png)，暂存或洗牌清除撤回记录时会[说明原因](docs/screenshots/cat-tile-stash-undo-note.png)。使用 `CAT_TILE_PERF=1` 运行 `node --test tests/cat-tile.browser.test.mjs` 可测[第 20 关](docs/screenshots/cat-tile-level20-opening.png)从松手事件到 Canvas 绘制完成的延迟。

### 星球合成

横向拖动瞄准，松手投放；也可以直接点舱内的位置。两颗同种天体相撞自动升级，连续合成提高倍率。从陨石到黑洞有 11 种手绘天体，合成过的天体会解锁图鉴。舱内天体持续两秒越过警戒线就结算。消除一颗和摇晃舱室可各补给一次模拟广告；最高分保存在本机，分享为离线占位。

| 实测：合成地球并触发两连 | 实测：越过警戒线后结算 |
| --- | --- |
| <img src="docs/screenshots/star-merge-flight.png" width="260" alt="采集舱中完成地球合成，显示瞄准线、下一颗月球以及两连冲击波"> | <img src="docs/screenshots/star-merge-result.png" width="260" alt="天体越过警戒线超时，结算显示 421 分和再玩、分享入口"> |

瞄准时拖出舱体会显示[松手取消](docs/screenshots/star-merge-cancel-drop.png)；拖回舱内仍可投放。重开后的短暂防误触不会把连续点击当成投放。切后台会保留[图鉴](docs/screenshots/star-merge-atlas-retained.png)及已确认的[模拟补给](docs/screenshots/star-merge-reward-resumed.png)。使用 `STAR_MERGE_PERF=1` 运行 `node --test tests/star-merge.browser.test.mjs` 可复测 44 球密集场景。

### 萌兵割草

拖动浮动摇杆走位，武器自动攻击。捡经验宝石升级，每次从三项中选一项；五把武器都能升到 5 级，与对应的 2 级被动搭配即可进化。躲开冲角和铃巫的攻击，捡宝箱、血瓶和磁铁补给。第 5 分钟苔冠王登场，击败它并撑满五分钟才算胜利。结算金币可强化攻击、生命或拾取范围，还能解锁三位初始武器不同的队友；最佳时间保存在本机。

| 实测：用摇杆走位 | 实测：升级三选一 | 实测：巡林结算 |
| --- | --- | --- |
| <img src="docs/screenshots/tiny-survivor-field.png" width="200" alt="拖动浮动摇杆，小鸡斥候在草甸上移动"> | <img src="docs/screenshots/tiny-survivor-upgrade.png" width="200" alt="拾取经验升级后，从三项守林秘籍中选择一项"> | <img src="docs/screenshots/tiny-survivor-result.png" width="200" alt="巡林结算，显示存活时间、击破数和金币"> |

新手静止受伤时会[突出摇杆](docs/screenshots/tiny-survivor-first-hurt.png)；结算的「回营地强化」直接打开强化面板。升级卡显示进化搭配和等级要求，所有技能满级后拾取经验会自动换成补给，不再弹窗中断首领战。音效、结算和购买都会先读取最新存档，避免旧标签页覆盖其他标签页的进度。

性能验收用 Playwright 的桌面 Chromium 移动视口（390×844，DPR 2）连续采样 5 秒：至少 324 名同屏敌人，帧间隔 p95 ≤ 20 ms。验收环境为 Windows Server 2022、Chromium 156、NVIDIA Tesla T4（GRID 596.86 / WDDM，Canvas 2D 和光栅化已启用硬件加速）。游戏场景在逻辑分辨率下批量绘制缓存精灵，再合成到高 DPI 画布，界面文字保持原分辨率。另有 300 秒固定步长模拟，持续验证 320+ 敌人及对象池复用。未在手机真机或微信／小红书原生包上验证。

### 拧螺丝大作战

点按没被挡住的彩钉：同色装盒，每盒集满三颗自动飞走换新盒；不匹配的进入五格暂存架，满架就失败。板子只剩一颗钉时会绕钉摆动，全部拆下后翻落；等动画停下再判断新的遮挡。30 个固定种子工单从单板教学逐步增至 18 块叠板，求解器验证每关可无道具过关。加孔、拆板锤和清暂存均可模拟补给一次，不加载广告。最佳星级、进度及音效开关保存在浏览器。

| 实测：第三工单铰链摆动 | 实测：第三工单三星结算 |
| --- | --- |
| <img src="docs/screenshots/screw-jam-workshop.png" width="260" alt="第三工单中叠板只剩一颗螺丝，板子绕它摆动，下面露出其它彩钉"> | <img src="docs/screenshots/screw-jam-result.png" width="260" alt="第三工单结算显示三颗星与庆祝彩带"> |

Playwright 在桌面 Chromium 移动视口中用触控完成前三个工单；另验证了[连续点按排队](docs/screenshots/screw-jam-queued.png)，掉落动画结束后才重新检查并执行下一次点击。拔钉时点道具会[提示稍候](docs/screenshots/screw-jam-busy-tool.png)。以 `SCREW_JAM_PERF=1` 运行 `node --test tests/screw-jam.browser.test.mjs` 可复测 [第 30 单](docs/screenshots/screw-jam-order-30-review.png) 的动画帧间隔。未验证手机真机或微信／小红书原生包。

### 黑洞大胃王

街区对战开局有 [8 秒护盾提示](docs/screenshots/hole-city-arena-shield.png)，前 20 秒对手不会追吞玩家。附近有能吞掉玩家的大洞时会出现[红色边缘预警](docs/screenshots/hole-city-arena-warning.png)，出局后底部改为[观战说明](docs/screenshots/hole-city-arena-spectator.png)。

按住街区拖动浮动摇杆，先吞比洞口小的路锥、行人和消防栓，再长大吞汽车、货车和房子。太大的活动物会被推开，树木和房屋会挡路。吞入的物件会倾斜、下坠缩小；连吞有飘字，吃大件会短暂屏震。120 秒街区对战有四个离线 AI：大洞会追吞小洞，时间到按洞的大小排行，出局后可观战。经典模式有市区、公园、海滩、夜市、农场等十张种子地图，限时吃掉指定品类的目标比例。金币可在商店解锁纯外观皮肤，金币、皮肤、最高经验与关卡通关记录保存在当前浏览器。

| 实测：晴空市区经典模式 | 实测：经典目标达成 | 实测：两分钟对战排行 |
| --- | --- | --- |
| <img src="docs/screenshots/hole-city-classic.png" width="200" alt="经典街区里的黑洞、城市物件、目标进度与屏幕摇杆"> | <img src="docs/screenshots/hole-city-clear.png" width="200" alt="经典市区完成吞噬目标，结算显示金币奖励"> | <img src="docs/screenshots/hole-city-ranking.png" width="200" alt="街区对战两分钟结束，按洞口大小展示五名参赛者"> |

经典街区选关卡片列出要收集的品类，[星灯夜市卡片](docs/screenshots/hole-city-night-market-card.png)使用高对比度底色。入场后，实心黄点表示现在就能吞的目标，空心点表示要先长大。还差 1–3 个目标时，[画面边缘的箭头](docs/screenshots/hole-city-night-market-arrows.png)指向屏外可吞目标。另见[第 10 张图：蜜桃果园](docs/screenshots/hole-city-orchard.png)与[超时结算](docs/screenshots/hole-city-orchard-timeout.png)。试玩用桌面 Chromium 移动视口、Playwright 触屏输入与虚拟时钟；未验证手机真机或微信／小红书原生包。

### 方块爆爆乐

每批拿三块，随意选择摆放顺序。拖动时方块浮在手指上方，棋盘标出落点和将清除的行列；没有任何合法落点的块会变灰。一次清多线可拿额外分，连续多次放置都清线可叠加倍率，全盘清空再加 300 分。经典模式根据分数调整形状权重，每次发牌前以回溯模拟消行，保证至少有一种方案放完当批三块，但摆错位置仍可能结束游戏。

宝石冒险有 30 关：在步数内消除指定颜色宝石所在的行列。卡死时仅在游戏找到通关路线后提供模拟复活，清空中心九格，不补步、不赠送宝石；否则[直接提示重新挑战](docs/screenshots/block-blast-adventure-revive-unavailable.png)。模拟复活期间切到后台会冻结倒计时，回到游戏后点「继续」再完成。三套主题、经典最高分、通关记录和音效开关存于当前浏览器。

| 实测：拖放与清线预览 | 实测：清线与三连 | 实测：首关宝石结算 |
| --- | --- | --- |
| <img src="docs/screenshots/block-blast-preview.png" width="200" alt="拖起一枚邮票，落点所填满的宝石行被高亮"> | <img src="docs/screenshots/block-blast-clear.png" width="200" alt="第三次连续清线，显示碎裂粒子和 Excellent 称赞"> | <img src="docs/screenshots/block-blast-result.png" width="200" alt="收齐首关宝石后，结算显示订单完成及下一关入口"> |

拖到无效落点时浮块会变灰，松手会退回原位，不扣步数。清线称赞在下一次拖动期间不会盖住棋盘。经典模式提示无落点时可复活一次，[冒险步数用尽](docs/screenshots/block-blast-adventure-exhausted.png)不显示该提示。另见[第 30 关清线预览](docs/screenshots/block-blast-late-preview.png)。Playwright 使用桌面 Chromium 移动视口测试触屏拖放、清线、续局和存档；未验证手机真机或微信／小红书原生包。

### 喵喵奶茶铺

看动物客人的小票，依次选杯型、茶底、小料、冰或热，最后封口。设备制作需要时间；点工作台上的另一杯可让多台设备并行工作。拖动成品送餐，快速送对拿小费，连续送对有额外奖励，错单或等太久会让客人失去耐心。

每个营业日 90 秒，30 天逐步解锁新茶、小料、甜点机和急客 VIP、双份单及挑剔客。按出餐数评星，一星可解锁下一天。营业收入可以买提速、扩容、装修、自动递餐机和自动封口的猫店员。晚高峰程序化伴奏加快；星级、升级、余额和音效设置保存在本机。

打烊前离开时，如果今天已有收入，会先[显示即将放弃的金额](docs/screenshots/tea-shop-confirm-abandon.png)；取消可继续营业。在另一标签页切换音效不会覆盖已结算的收入和星级。

| 实测：制作台 | 实测：出餐飞币 | 实测：打烊结算 |
| --- | --- | --- |
| <img src="docs/screenshots/tea-shop-counter.png" width="200" alt="动物顾客与奶茶小票，茶底设备正在运行"> | <img src="docs/screenshots/tea-shop-service.png" width="200" alt="拖给动物顾客后显示出餐飞币及小费"> | <img src="docs/screenshots/tea-shop-result.png" width="200" alt="营业日结束后显示星级、出餐数量和金币收入"> |

成品拖到空座位时会回到出餐台并显示说明，不会扣耐心或消耗成品。HUD 显示已出餐份数，并高亮[当天的下一星档](docs/screenshots/tea-shop-star-progress.png)。另见[第 30 天菜单与空座反馈](docs/screenshots/tea-shop-late-counter.png)、[经营升级](docs/screenshots/tea-shop-upgrades.png)与[零星打烊](docs/screenshots/tea-shop-late-failed.png)。在桌面 Chromium 移动视口用 Playwright 模拟触屏并加快浏览器时钟，未在手机真机或微信／小红书原生宿主测试。

### 蔬菜保卫战

点空地建塔，选中塔查看射程、升级或卖出。豌豆点射、洋葱减速、辣椒群灼烧、玉米炮溅射、蘑菇贯穿破甲；注意辣椒和玉米炮打不到飞蛾。15 座菜园有独路、分岔、汇合和多入口，害虫包括快蚁、甲虫、飞蛾、分裂瓢虫、治疗蜂和虫王。查看预告后可提前出波赚金币，也可等自动开波。点击冰冻图标可全园控制，陨石需要点选落点；两项技能有冷却，支持 1×／2× 和暂停。

守住菜篮按剩余生命评星：13–15 命三星，8–12 命两星，其余胜利一星。星级、关卡进度与音效开关保存在本机；在另一标签页改音效也不会覆盖已拿到的星。平衡脚本用路径覆盖挑位，混合塔升级并按虫群释放技能；另用空阵和只种豌豆的策略对照。

| 实测：建塔与射程 | 实测：陨石实战 | 实测：首关三星 |
| --- | --- | --- |
| <img src="docs/screenshots/veggie-defense-build-roles.png" width="200" alt="建造面板比较蔬菜塔的价格、作用和可攻击目标"> | <img src="docs/screenshots/veggie-defense-battle.png" width="200" alt="陨石落向菜园路径上的害虫"> | <img src="docs/screenshots/veggie-defense-result.png" width="200" alt="守住菜篮后的三星结算"> |

靠近种植位边缘时会选中最近的种植位，[混合波次预告](docs/screenshots/veggie-defense-mixed-preview.png)会同时显示对空和破甲提示。另见[多入口实战](docs/screenshots/veggie-defense-late-field.png)与[失守结算](docs/screenshots/veggie-defense-late-failed.png)。在桌面 Chromium 移动视口用 Playwright 触控并加快浏览器时钟进行试玩，未在手机真机或微信／小红书原生宿主测试。

### 弹珠肉鸽

从底部发射区任意横向位置向上拖动，沿两段反弹虚线瞄准，松手逐颗发射。拾取 `+1` 光环能增加后续回合的弹珠数。弹珠回到底部后，砖阵下降一格；最靠下的危险区域会提前亮红，砖阵触底结算。可以切换 1×／2×／4×，或提前一键收回（未发出的弹珠也会取消）。砖块碰撞使用连续扫掠检测。

每五回合从三件遗物中选一件，12 种效果可叠级组合。砖阵包含炸弹、护盾、移动、治疗和钻石金币砖；每 25 回合出现能治疗邻砖、回血和召唤护盾砖的 Boss。击碎砖块赚金币，买纯外观涂装或扩充起始遗物池；金币、装备及最高回合保存在本机。

多次拾取和碎砖奖励合并显示在[棋盘上方](docs/screenshots/ball-rogue-feedback.png)，不遮住砖块血量。

| 实测：两段反弹预判 | 实测：连发与拾取 | 实测：遗物三选一 |
| --- | --- | --- |
| <img src="docs/screenshots/ball-rogue-aim.png" width="200" alt="拖动发射口，虚线预测前两段弹射轨迹"> | <img src="docs/screenshots/ball-rogue-volley.png" width="200" alt="连发弹珠碰碎钻石砖，拾取加一光环"> | <img src="docs/screenshots/ball-rogue-relic.png" width="200" alt="完成第五回合后从三件遗物中选一件"> |

Playwright 使用桌面 Chromium 的移动触屏视口和加速虚拟时钟，按弹道搜索给出的方向逐回合触屏发射，通过[第 25 回合 Boss](docs/screenshots/ball-rogue-boss.png)。未在手机真机或微信／小红书原生宿主验证。

### 云端叠叠高

方块沿两个方向交替滑过等距塔顶。跟随塔顶的落点轮廓，在轮廓变金时点屏幕可拿到 Perfect；超出的部分会被切掉、翻滚坠落，整块落空即结算。Perfect 有光圈、回弹和递升音阶；连续三个 Perfect 恢复少许宽度。盖住浮币的投影可收集金币。

每 25 层改变节奏和主题，出现窄梁、圆柱、风偏和更快的滑块；相机跟随塔顶，白日逐渐转为黄昏、星空和太空。无尽和本地日期种子的每日挑战分开记最高层数。金币可解锁积木材质和天空主题；每局可通过一次离线模拟广告复活。

| 实测：多余部分翻落 | 实测：Perfect 连击 | 实测：轨道段 | 实测：纪录与复活 |
| --- | --- | --- | --- |
| <img src="docs/screenshots/sky-stack-cut.png" width="177" alt="第一层切片翻滚掉落"> | <img src="docs/screenshots/sky-stack-perfect.png" width="177" alt="第六层 Perfect 光圈与金币反馈"> | <img src="docs/screenshots/sky-stack-orbit.png" width="177" alt="叠到轨道段后的星空、卫星和塔楼"> | <img src="docs/screenshots/sky-stack-result.png" width="177" alt="结算显示层数纪录及模拟广告复活"> |

Playwright 使用桌面 Chromium 的移动触屏视口和虚拟时钟，另记录了[第 25 层进入黄昏](docs/screenshots/sky-stack-dusk.png)和[每日挑战第 52 层圆平台](docs/screenshots/sky-stack-daily-round.png)。未在手机真机或微信／小红书原生宿主上验证。

### 画线救狗狗

从空白处画一笔，墨线遇到实物会停住，画布会提示绕开障碍、用墨耗尽或线条太短；抬手后整条折线作为一个胶囊链刚体下坠、转动，能挡住会绕障的追击蜂群。防守满 10 秒即可过关，墨水用量越少星越多；被蜂刺或碰到尖刺、水、岩浆都会失败。

30 关有护棚、平台和窄口等布局；蜂群数量和速度随进度提高，留给试画的相对墨量收紧。终章有双蜂巢、窄口、风扇和尖刺，防护线需要卡住通路。抬手后点「倍速」可切换 1×／2×，防守目标仍是游戏内 10 秒。模拟广告只显示参考轮廓，不自动画线。各关最高星级与音效开关保存在本机。每关参考折线与玩家共用画线和物理逻辑，测试回放完整十秒。

| 实测：一笔画出防护 | 实测：蜂群撞上墨线 | 实测：三星结算 | 实测：防护失败 |
| --- | --- | --- | --- |
| <img src="docs/screenshots/save-doge-draw.png" width="177" alt="沿提示画一笔，墨水条随画线扣减"> | <img src="docs/screenshots/save-doge-swarm.png" width="177" alt="墨线落地后支撑成棚，蜜蜂被挡在外面"> | <img src="docs/screenshots/save-doge-result.png" width="177" alt="撑满十秒，狗狗吐舌并结算三星"> | <img src="docs/screenshots/save-doge-lost.png" width="177" alt="蜂群突破后显示哭脸和失败原因"> |

Playwright 使用桌面 Chromium 的移动触屏视口及虚拟时钟，记录了第 30 关的[蜂群围攻](docs/screenshots/save-doge-late-swarm.png)与[三星结算](docs/screenshots/save-doge-late-win.png)。未在手机真机或微信／小红书原生宿主上验证。

### 贪吃蛇大作战

拖动浮动摇杆转向；按住右侧按钮或把摇杆推到外圈保持片刻即可冲刺。吃光点会变长变粗；冲刺消耗长度并在尾后留下能量。别让头撞上边界或其他蛇的身体，也可以绕圈封住对手的去路。出局会掉落能量，短时间连续击杀可赚额外金币。

3200 × 3200 的竞技场内有 26 位具名 AI，开局以不同朝向和弯曲姿态散布，随后觅食、绕圈围猎、遇敌撤退或冲刺拦截。开局一分钟后，对手巡航速度逐步提高，四分钟时达到上限；玩家移速及冲刺规则不变。小地图显示位置，实时榜显示前十名，点榜首可[折叠为当前名次](docs/screenshots/snake-io-rank-collapsed.png)，腾出视野；无尽模式每局可模拟广告复活一次，五分钟赛出局后自动重生，按终场长度排名。金币可换花纹和头饰，历史最高长度保存在本机。

| 实测：开局竞技场 | 实测：按住冲刺 | 实测：无尽结算 | 实测：头饰补给站 |
| --- | --- | --- | --- |
| <img src="docs/screenshots/snake-io-arena.png" width="177" alt="开局的小地图、长度榜和同屏对手"> | <img src="docs/screenshots/snake-io-boost.png" width="177" alt="触屏冲刺时的光亮尾迹和冲刺按钮"> | <img src="docs/screenshots/snake-io-result.png" width="177" alt="无尽结算中的最高长度和模拟广告复活"> | <img src="docs/screenshots/snake-io-shop.png" width="177" alt="使用金币选购头饰的补给站"> |

蛇身用定长环形缓冲记录轨迹，空间哈希筛选碰撞；地图常驻至少 104,000 个能量点，只绘制视野内的分块，颜色相同的能量点批量绘入缓存。另有触屏完成的[五分钟赛结算](docs/screenshots/snake-io-timed-finish.png)。桌面 Chromium 在 390 × 844、DPR 2 的模拟触屏视口下，开局至少 20 条 AI 蛇同屏的一次复测记录为中位数 16.9 ms、p95 17.1 ms（239 帧）；外部复查曾测得 p95 33.4 ms。帧时间随运行环境和负载变化，不是设备性能承诺。未测试手机真机或微信／小红书原生宿主。

### 深海钓鱼王

左右拖动鱼钩，躲过下潜路上的鱼群。一碰到鱼或到达鱼线极限就开始收线；回来时改为主动勾鱼，遇到水母会掉一条。出水后，鱼和宝箱依次飞起，及时点中换金币；在连击倒计时条耗尽前继续命中可叠加倍率。

从近海到珊瑚礁、冰海、深渊和火山海沟，五片海域各有八种鱼，共 40 种，按深度分布，包含稀有与传说鱼。把鱼带上岸就能记入图鉴；点中后赚到的金币可升级鱼线长度、容量、下沉速度和拍击范围。每日任务按本地日期更新，离线渔船按分钟积攒金币，最多计算八小时。进度和音效设置保存在本机。

| 实测：潜入鱼群 | 实测：飞鱼出水 | 实测：拍击金币 | 实测：渔获入港 |
| --- | --- | --- | --- |
| <img src="docs/screenshots/deep-fishing-dive.png" width="177" alt="在有光柱的海水里操控鱼钩绕开鱼群"> | <img src="docs/screenshots/deep-fishing-air.png" width="177" alt="渔船收线后，鱼跃到空中"> | <img src="docs/screenshots/deep-fishing-coins.png" width="177" alt="点中飞鱼后金币四散"> | <img src="docs/screenshots/deep-fishing-result.png" width="177" alt="统计渔获、深度、金币和最高连击"> |

Playwright 使用桌面 Chromium 的移动触屏视口和虚拟时钟验证三段操作、后台暂停、离线收益、升级和存档，并触屏打完火山海沟的[下潜](docs/screenshots/deep-fishing-trench-dive.png)与[结算](docs/screenshots/deep-fishing-trench-result.png)。未测试手机真机或微信／小红书原生宿主。

### 甜点消消乐

在 8 × 9 棋盘上滑动相邻甜点。三连消除，四连做出条纹，L／T 形做出包装炸弹，五连生成彩虹球；交换两个特效可打出交叉光束、三行三列、大范围爆炸或全屏消除。甜点掉落后继续连锁计分。静止五秒会标出一步，无解时自动洗牌且不扣步。

糖霜王国路线有五站、40 关：达到分数、收集指定甜点、清单双层果冻、解开冰层、阻止巧克力扩散或运送樱桃到底。订单达标后，剩余步数会转为「甜蜜狂欢」特效。每关有一次棒棒糖锤、交换手套和离线模拟广告 +5 步，不设体力限制。星级、进度和音效设置保存在本机。

| 实测：地图路线 | 实测：果冻棋盘 | 实测：特效合并 | 实测：甜蜜狂欢 |
| --- | --- | --- | --- |
| <img src="docs/screenshots/candy-match-map.png" width="177" alt="糖霜庭院路线与已评星关卡"> | <img src="docs/screenshots/candy-match-double-jelly.png" width="177" alt="双层果冻用两层边框标记"> | <img src="docs/screenshots/candy-match-special.png" width="177" alt="条纹与包装炸弹清除三行三列"> | <img src="docs/screenshots/candy-match-party.png" width="177" alt="甜蜜狂欢将剩余步数兑换为特效"> |

拖动时可[预览将要交换的相邻格](docs/screenshots/candy-match-drag-preview.png)，越过棋盘边缘不会扣步。测试包括前六关、七个后期关卡（含[第 40 关结算](docs/screenshots/candy-match-final-order.png)）的 Playwright 触屏流程、特效／道具专项以及 40 关解法回放。目标优先的模拟玩家不用道具可通关 40/40；偏爱高分、带随机性的模拟玩家每站各试 24 次，通过数为 24、19、17、19、19。此结果用于比较关卡，不代表真实玩家通过率。

锤子单点目标，手套依次点按两个相邻格；拖出起始格再松手会取消这次点按，不消耗道具。补过五步后若再次耗尽，结算会说明[本局补步已使用](docs/screenshots/candy-match-refill-used.png)。

动画抽帧：[第 1 关交换](docs/screenshots/candy-match-early-swap.png) → [消除](docs/screenshots/candy-match-early-burst.png) → [掉落](docs/screenshots/candy-match-early-fall.png)；[第 31 关交换](docs/screenshots/candy-match-late-swap.png) → [消除](docs/screenshots/candy-match-late-burst.png) → [掉落](docs/screenshots/candy-match-late-fall.png)。另留有[巧克力蔓延](docs/screenshots/candy-match-spread.png)、[樱桃送达](docs/screenshots/candy-match-late-cherry.png)和[步数耗尽](docs/screenshots/candy-match-out.png)的实测图。浏览器验证使用桌面 Chromium 移动触屏视口和虚拟时钟，未测试手机真机或微信／小红书原生宿主。

### 合成小庄园

在 7×9 棋盘拖动两件同类同级物品合成；园艺、烘焙、工具、花艺、茶具和宠物用品各有 8 级。生成器每次用 1 体力，短暂冷却后可再次取货。满盘时可以合成腾格、拖到背包收纳，或确认出售。奶奶、邮差和小猫各有订单；每两张订单攒够 2 颗星，修复一处景观并听一段故事，共 15 处。

体力上限 36。前十处修复期间，每 30 秒恢复 1 点；之后每五分钟恢复 1 点，关闭游戏也会恢复到上限。订单显示还需要生成多少原料，顶部显示补给倒计时。每日包裹最多补 12 点体力，每修复三处掉落一个宝箱，最多补 16 点体力；若会溢出，可以稍后再领。奖励金币可扩容背包。棋盘、背包、体力、任务和音效设置保存在本机，不用联网。

| [拖动吸附](docs/screenshots/merge-manor-drag.png) | [合成弹跳](docs/screenshots/merge-manor-merge.png) | [首处修复动画](docs/screenshots/merge-manor-repair-frame.png) | [庄园庆典](docs/screenshots/merge-manor-final.png) |
| --- | --- | --- | --- |
| <img src="docs/screenshots/merge-manor-drag.png" width="177" alt="种子吸附到相同物品所在格"> | <img src="docs/screenshots/merge-manor-merge.png" width="177" alt="种子合成幼芽，奶奶的订单可交付"> | <img src="docs/screenshots/merge-manor-repair.png" width="177" alt="门廊修好，原本的废墟变为小屋"> | <img src="docs/screenshots/merge-manor-final.png" width="177" alt="十五处景观全部修好，庄园举办庆典"> |

生产逻辑测试从空白存档生成物品、合成、交单并完成 15/15 处修复，也覆盖自然填满棋盘后的恢复。Playwright 使用桌面 Chromium 移动触屏视口，从空白存档验证首单、整理和延后领奖，并从后期存档验证满盘恢复、最后两单和庆典。设置 `MERGE_MANOR_SCREENSHOTS=docs/screenshots` 运行 `node --test tests/merge-manor.browser.test.mjs` 可重拍。未验证手机真机或微信／小红书原生宿主。

### 节奏喵喵

四轨下落音符有点按、长按和按住后沿箭头划动。狂热档的金线双押需要两指同按，也会要求一指按住长音符，另一指连续点拍。判定线以 WebAudio 音频时钟同步；Perfect／Great／Good 窗口为 ±45／90／140 毫秒，超出为 Miss。命中亮起对应轨道的光柱，Perfect 有冲击环，Miss 短暂红闪；猫咪在 50／100／200 连击时换舞姿。

8 首合成曲约 **65–94 秒**，有前奏、主歌、副歌、间奏、副歌再现与尾声，编曲按段改变鼓组、贝斯、和弦与旋律。风格覆盖流行、电子、摇摆爵士、古风五声、8-bit、Lo-fi、放克和合成波。轻拍、律动、狂热三档分别为 **97、197–199、385–397** 个音符。前奏、间奏和尾声把密度降下来；双押与长按叠点集中在主歌和副歌。

结算列出 S／A／B／C、四类判定计数、加权准确率、最大连击和全连，以及成功命中的偏早／对拍／偏晚次数、带方向的平均偏差和平均绝对偏差。按键起拍在 ±12 毫秒内算对拍，正值表示偏晚；可用八拍校准向导或以 5 毫秒步进微调。任一难度完整演奏并达到当曲的分数门槛可解锁下一首；已解锁曲目不受调整影响。每日从已解锁曲目推荐一首，记录保存在本机。后台自动暂停，恢复倒数三秒；长按中断可在倒数时先按回原轨。

| 实测：选曲 | 实测：音符接近判定线 | 实测：击中光效 | 实测：S 级全连 |
| --- | --- | --- | --- |
| <img src="docs/screenshots/beat-cat-songbook.png" width="177" alt="八首曲目的选曲页与三档难度"> | <img src="docs/screenshots/beat-cat-approach.png" width="177" alt="音符下落到判定线前"> | <img src="docs/screenshots/beat-cat-hit.png" width="177" alt="Perfect、猫咪连击与轨道光点"> | <img src="docs/screenshots/beat-cat-result.png" width="177" alt="S 级全连的结算与新曲解锁"> |

另有[困难档双押](docs/screenshots/beat-cat-hard-chord.png)、[连击里程碑](docs/screenshots/beat-cat-hard-milestone.png)、[困难档结算](docs/screenshots/beat-cat-hard-result.png)、[八拍校准](docs/screenshots/beat-cat-calibration.png)和[继续倒数](docs/screenshots/beat-cat-resume.png)截图。

设置 `BEAT_CAT_SCREENSHOTS=docs/screenshots`，运行 `node --test tests/beat-cat.browser.test.mjs` 可重拍触屏自查截图。未验证手机真机、微信或小红书原生宿主，也未以外部录音测量扬声器端到端延迟。

### 停车场大逃脱

沿车头或车尾方向滑动：短滑挪位，出口畅通时长滑驶出。滑得比空位远时，车会停在最远的空位；前方一步都走不了才会弹回，不扣步。出库车停在线前，让行人和来车先过。六个街区共 42 关，由 BFS 校验可解并标记最少步数；依次加入三格卡车、单向道、地面按钮闸门、转盘和限时／限步。每局有一次吊车和两次撤回，使用后最高一星。每日挑战按本地日期轮换，主线和每日首次获得或提高星级都能赚金币，用于收集四套车队涂装。

| 新手停车场 | 撞停回弹 | 道路礼让 | 第 42 关转盘 |
| --- | --- | --- | --- |
| <img src="docs/screenshots/car-escape-lot.png" width="177" alt="新手三辆车的俯视停车场与出口方向"> | <img src="docs/screenshots/car-escape-rebound.png" width="177" alt="遇到障碍后闪出碰撞反馈并回弹"> | <img src="docs/screenshots/car-escape-yield.png" width="177" alt="汽车在停车线等待来车通过"> | <img src="docs/screenshots/car-escape-turntable.png" width="177" alt="末关汽车在闸门关闭时旋转"> |

另见[首页](docs/screenshots/car-escape-home.png)、[拖动预览](docs/screenshots/car-escape-blocked-preview.png)、[首关三星](docs/screenshots/car-escape-win.png)、[闸门开启](docs/screenshots/car-escape-gate.png)、[超时](docs/screenshots/car-escape-timeout.png)、[末关三星](docs/screenshots/car-escape-final.png)和[车队展厅](docs/screenshots/car-escape-shop.png)。[设计与验收记录](games/car-escape/GDD.md)。设置 `CAR_ESCAPE_SCREENSHOTS=docs/screenshots` 后运行 `node --test tests/car-escape.browser.test.mjs` 可重拍。

### 喵喵酷跑

横划换道、上划跳跃、下划翻滚，空中和翻滚时也能改道。列车既能绕开也能跳上车顶；金币、磁铁、双倍、喷气背包和滑板分布在不断提速的站台上。第一次无保护撞击让保安狗追近，第二次被抓；每局可模拟复活一次。每个区块都在最高速度下检验通路，完成三个并行任务可提高分数倍率，收集每日 MEOW 字母可兑换金币。角色、滑板外观及进度保存在本地。

| 日落轨道 | 跳过矮栏 | 翻滚钻杆 | 奔跑于列车车顶 |
| --- | --- | --- | --- |
| <img src="docs/screenshots/cat-runner-station.png" width="177" alt="日落车站的三条轨道与前方路障"> | <img src="docs/screenshots/cat-runner-jump.png" width="177" alt="猫咪向上划后跳过矮栏"> | <img src="docs/screenshots/cat-runner-roll.png" width="177" alt="猫咪翻滚钻过高杆"> | <img src="docs/screenshots/cat-runner-roof.png" width="177" alt="猫咪落在列车上继续跑"> |

另见[首页](docs/screenshots/cat-runner-home.png)、[空中金币走廊](docs/screenshots/cat-runner-jet.png)、[保安狗追近](docs/screenshots/cat-runner-chase.png)、[首次结算](docs/screenshots/cat-runner-first-result.png)、[寻宝结算](docs/screenshots/cat-runner-result.png)、[任务与寻宝](docs/screenshots/cat-runner-missions.png)和[滑板商店](docs/screenshots/cat-runner-shop.png)。[设计与验收](games/cat-runner/GDD.md)。设置 `CAT_RUNNER_SCREENSHOTS=docs/screenshots` 后运行 `node --test tests/cat-runner.browser.test.mjs` 可重拍。另设 `CAT_RUNNER_PERF=1` 可测移动视口 DPR 2 的[最高速度](docs/screenshots/cat-runner-max-speed.png)帧间隔。

## 开发

- [`games/`](games/README.md)：每款游戏入口独立放在 `games/<id>/`，使用仓库内共享资源，无需第三方运行时、服务器或打包。
- [`shared/`](shared/)：各游戏在首绘前加载 Noto Sans SC 的本地 WOFF2 子集，可在无系统中文字体及离线网页环境下使用。[SIL Open Font License 1.1](shared/OFL.txt)。新增文案后，可用 `python scripts/subset-font.py path/to/NotoSansSC-wght.ttf` 更新子集（构建工具依赖 FontTools、Brotli）。
- [开发方法论](docs/方法论.md) · [微信 / 小红书平台适配](docs/平台适配.md)。
- `npm test`：验证大厅、三消与螺丝关卡求解、刚体碰撞与长时间堆叠、割草波次和进化、黑洞目标与大小判定、方块发牌和宝石关卡、奶茶经营、塔防布阵平衡、弹珠扫掠与 Boss、等距叠塔、狗狗解谜参考线回放，以及浏览器触控、存档、道具和同屏压力。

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

设置 `CAT_TILE_SCREENSHOTS=docs/screenshots`、`STAR_MERGE_SCREENSHOTS=docs/screenshots`、`TINY_SURVIVOR_SCREENSHOTS=docs/screenshots`、`SCREW_JAM_SCREENSHOTS=docs/screenshots`、`HOLE_CITY_SCREENSHOTS=docs/screenshots`、`BLOCK_BLAST_SCREENSHOTS=docs/screenshots`、`TEA_SHOP_SCREENSHOTS=docs/screenshots`、`VEGGIE_DEFENSE_SCREENSHOTS=docs/screenshots`、`BALL_ROGUE_SCREENSHOTS=docs/screenshots`、`SKY_STACK_SCREENSHOTS=docs/screenshots` 或 `SAVE_DOGE_SCREENSHOTS=docs/screenshots` 后运行对应浏览器测试可重拍实测图。

设置 `SNAKE_IO_SCREENSHOTS=docs/screenshots` 后运行 `node --test tests/snake-io.browser.test.mjs` 可重拍《贪吃蛇大作战》实测图。

设置 `DEEP_FISHING_SCREENSHOTS=docs/screenshots` 后运行 `node --test tests/deep-fishing.browser.test.mjs` 可重拍《深海钓鱼王》实测图。

设置 `CANDY_MATCH_SCREENSHOTS=docs/screenshots` 后运行 `node --test tests/candy-match.browser.test.mjs` 可重拍《甜点消消乐》实测图。

如需录制《萌兵割草》压力场景的 Chrome Performance trace，可设置 `TINY_SURVIVOR_TRACE` 为工作区外的 JSON 文件路径，运行 `node --test --test-name-pattern='live browser frame cadence' tests/tiny-survivor.browser.test.mjs`。trace 本身有开销，验收帧间隔请关闭该变量另测。
