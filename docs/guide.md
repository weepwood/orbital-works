# 星轨工厂 V2.1 操作与开发指南

[在线游玩](https://weepwood.github.io/orbital-works/) · [图文手册](https://weepwood.github.io/orbital-works/guide/) · [版本下载](https://github.com/weepwood/orbital-works/releases/tag/v2.1.0)

## 从一座万格工厂开始

按 B 选择「万象晶格阵」，按 M 检查活跃网络和 Worker 数，按 P 查看线程分色。地图中的「下一处交界」会把镜头送到线程交接位置。黄色菱形标出跨线程线路的来源格。按 F 回到全厂。

![万象晶格阵的四路计算区域](photos/sectors.jpg)

下表统计第 180 至 240 个游戏秒内的交付。设备格含能源、生产、运输和收货设施。交接次数按四路分配统计，每一次成功交接计一件次。同一件货物可以多次跨区。三个预设分别只有一个活跃物流网络。

| 可导入布局 | 设备格 | 分区 | 芯片 | 蓄电池 | 机械臂组件 | 已通货的线程交界 | 交接次数 |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| [焰心螺旋城](https://weepwood.github.io/orbital-works/blueprints/14-焰心螺旋城.json) | 13,935 | 338 | 2,752 | 2,599 | 1,168 | 71 / 71 | 2,919 |
| [双翼星河港](https://weepwood.github.io/orbital-works/blueprints/15-双翼星河港.json) | 13,191 | 343 | 2,754 | 2,235 | 1,083 | 46 / 46 | 1,781 |
| [万象晶格阵](https://weepwood.github.io/orbital-works/blueprints/16-万象晶格阵.json) | 25,932 | 704 | 3,845 | 2,964 | 1,756 | 81 / 81 | 3,225 |

- 螺旋城有 108 座车间，沿长干线向内供货。在 (-107, -130) 查看分流口。
- 星河港的左右岸共 98 座车间。在 (0, 0) 看三向合流，在 (-6, 5) 查看机械臂取货。
- 晶格阵有 144 座车间。按 M 输入 (-3, 21) 看跨线桥，(16, -23) 是三种材料交汇的总装机。

### 大地图与计算调度

沙盒地图为 513 × 513，最多放置 32,768 格设备与运输带。自由沙盒外围提供 240 个三矿群。地图中心作为大型生产线的起步用地。点击远景或小地图放大，按 M 查看全境、生产分区与实际调度，按 F 回到所有设备的全景。触屏可以使用地图按钮和双指缩放。

- 空地不分配设备记录。按 16 × 16 格维护设备和矿脉索引。视口改变时重建可视队列，远景缓存静态设备，小地图缓存布局和视野框。当工厂达到 6,000 格且投影单位小于 8 像素时，缓存整张工厂的等距投影与星空底图，按屏幕可见范围实时绘制传送带上的货物。放大后恢复逐格绘制。
- 自动模式下，达到 256 格的沙盒根据浏览器报告的处理器数量启动最多 4 个 Web Worker。也可在地图窗口选择主线程或手动设定 2、4 的上限。以实际有任务的 Worker 为准。模式对本次打开的游戏生效。拓荒使用主线程。
- 先在分区内解析出料、分流、桥和机械臂后方依赖，再合并跨区连接。按活跃格数量估算每路目标负载，至少 256 格。超过目标的重负载连通分量按长轴递归切分，小网按负载分配。地图的空间分区和 Worker 的计算范围分别维护。只有实际通货才累加交接量，按 P 可以查看。
- 保留全局序号和轮转起点。全局时钟为每秒 20 步，调度一次最多请求 8 步。存在跨线程连接时每步同步一次。缺电且尚有订单时每批仅一步，避免越过改变电力的订单。消息携带起始步，提交前核对布局修订号与代次。主线程在收齐结果后按步合并交付历史和订单，界面始终读取提交后的状态。
- 工厂状态在 Worker 中持续存在，传输可转移数组承载动态标量、稀疏库存与新增吞吐，省去每步重新克隆整个世界。浏览器禁止 Worker、发生异常或超时会回退到主线程。在小型地图上，通信成本可能高于直接计算，用 M 比较本机实际表现。
- 本机运行对照可见 [性能记录](benchmark.md)。桌面浏览器与 Node 测试各有不同的统计范围。

## 快速体验

- 顶栏「演示」播放三座万格工厂的 10 个镜头，共 40 秒。按空格暂停，键盘右方向键跳到下一镜，Esc 返回原厂。H 中保留经典、高级与 V2.0 巨型工厂导览。演示使用独立单线程世界。
- B 打开蓝图库，初次进入万格工厂使用构建时预运行 180 秒的快照，母港为 160 秒，其他三座巨型工厂 100 秒，高级线 80 秒，基础线 30 秒。重开和导入从零库存运行。预设和自由工厂独立存档。
- K 打开科技树并选择「进入挑战」。参考施工 → 双矿起步 → 预览施工 → 确认施工。按 4× 加速，铁板到站后研发精密冲压与光伏供能。进入后可点「参考施工」或按 K 继续。
- V 显示每格近 10 秒的吞吐与积压。库存以仓库面板为准，货物到达货运站后才计入交付。点击订单看近 60 秒交付趋势与积压设备。
- 1 至 8 为原建造工具，9 仓库，0 机械臂，J 合流器，L 跨线桥。R 旋转，X 拆除，Z 回退整次编辑，F 全览，G 网格，T 设备标签。选择模式拖拽平移，建造时按住 Shift 再拖动。滚轮或双指缩放。窄屏横向滑动建造栏。

## 产线与数据

下表为从空线启动后，第 180 至 780 个游戏秒的平均交付量。每格可能是机器、运输带、站点或电源。

| 巨型工厂 | 格数 | 分区 | 跨区连接 | 成品 / 分 |
| --- | ---: | ---: | ---: | --- |
| [极光织造港](https://weepwood.github.io/orbital-works/blueprints/10-极光织造港.json) | 768 | 16 | 48 | 电池 480 |
| [天琴芯片星阵](https://weepwood.github.io/orbital-works/blueprints/11-天琴芯片星阵.json) | 1,223 | 32 | 81 | 芯片 857.4 |
| [日冕总装环](https://weepwood.github.io/orbital-works/blueprints/12-日冕总装环.json) | 806 | 16 | 46 | 芯片 300、组件 133.2 |
| [群星工业母港](https://weepwood.github.io/orbital-works/blueprints/13-群星工业母港.json) | 3,492 | 64 | 242 | 电池 480、芯片 342.8、组件 266.8 |

| 高级蓝图 | 格数 | 充分供电下的交付量 | 操作建议 |
| --- | ---: | --- | --- |
| [双翼储能港](https://weepwood.github.io/orbital-works/blueprints/06-双翼储能港.json) | 72 | 80 枚蓄电池 / 分 | 将一个仓库的保留量改为 32，再改回 4 |
| [星核机械臂总装城](https://weepwood.github.io/orbital-works/blueprints/07-星核机械臂总装城.json) | 85 | 30 套组件 / 分 | 观察中央三路供料和齿轮瓶颈 |
| [霓虹分拣环](https://weepwood.github.io/orbital-works/blueprints/08-霓虹分拣环.json) | 69 | 铁板和铜板合计约 86 件 / 分 | 切换合流器的优先入口 |
| [日蚀芯片矩阵](https://weepwood.github.io/orbital-works/blueprints/09-日蚀芯片矩阵.json) | 84 | 100 枚芯片 / 分 | 暂停一座货运站后观察其余分支 |

从空线启动，去掉首分钟，再测 10 个游戏分钟。原有的量子芯片联合线、铁板起步线、齿轮线、电路板线和铜板分流线一并保留在 [16 套蓝图下载包](https://github.com/weepwood/orbital-works/releases/download/v2.1.0/orbital-works-2.1.0-blueprints.zip)。

### 施工与经济

沙盒建造免费，支持追加带矿点的布局。拓荒模式使用 17 × 17 固定地块和三处矿点，开局 58 块铁板，供电最高 60 MW。完成前三阶累计交付后，末阶要求连续 120 个游戏秒保持最近 60 秒交付至少 45 枚芯片。六张参考施工图只使用原有矿点，费用、科技和矿位均要通过校验。支线可先用储能试验线生产蓄电池，再研究伺服控制并建造拓荒伺服车间，最后切回芯片线通关。

建材按格一次扣除，拆除全额退还。已投入研究的材料不因拆除返还。研发会预留重建最短铁线所需的 12 块铁板（含可回收建材）。拆除、改建和换配方丢弃对应在制品，损失计入模拟账本。撤销回到编辑前的工厂时刻，历史最多保留 25 次，设备与矿脉累计超过 80,000 条时优先移除较早的撤销记录，刷新后清空。

### 兼容与存档

- 兼容 v1 和 v2 JSON，当前导出为 v2。顶层沿用 v、name、rocks、tiles、orders。JSON 导入上限 16 MiB，矿脉、设备清单各不超过 32,768 项。每格 x、y 是 -256 至 256 的整数，k 是设备类型，d 的 0、1、2、3 分别是右下、左下、左上、右上。
- 新增可选配置 product 指定装配配方，filter 用于分流器与机械臂，reserve 是 0 至 32 的仓库总保留量，priority 的 0、1、2、3 是轮流、右侧、后方、左侧。桥的上层沿 d，下层沿 (d+1)%4。旧版 gear 标志仍可读。
- 布局 JSON 不含实时库存、科技进度、余额和订单完成记录。外部导入只有一个槽位，再次确认导入会替换此前导入槽。导入作为独立沙盒，不会给拓荒模式添加矿点或资金。
- 每 8 秒、页面隐藏、退出和切换时尝试保存。小存档写入 localStorage。设备达到 256 格或矿点超过 4,096 个时优先写入 IndexedDB，数据库名 orbitalWorks.v2。主动关闭前请点击保存并确认成功。新版使用 orbitalWorks.3. 前缀，同一存储区的旧版 orbitalWorks.2. 和 orbitalWorks.1. 存档可读取并另存。不同浏览器、站点或本地路径可能隔离存储，旧档不会跨路径自动搬运。请保留旧版文件。
- 单人游戏，进度保存在当前浏览器。触控测试使用浏览器模拟。大地图时可关闭设备标签，使用 F 或缩放控制取景。

## 构建和验证

本次使用 Node.js 26.12.0 与 npm 11.20.0。在项目根目录执行下列命令。预编译 HTML 可直接运行，无需这些命令。

```sh
npm ci
npm run check
npm test
npm run build
npx playwright install chromium
npm run qa
npm run bench
npm run bench:network
node tests/max.mjs
```

如需另外检查 Firefox 和 WebKit，安装对应的 Playwright 浏览器后运行以下命令。

```sh
npx playwright install firefox webkit
BROWSER=firefox npm run qa
BROWSER=webkit npm run qa
```

可用 Python 在本机预览构建产物。

```sh
python3 -m http.server 8080 --bind 127.0.0.1 --directory dist
```

浏览器打开 [本机预览](http://127.0.0.1:8080/)。如需部署，游戏本身只需 dist/index.html。希望提供预设文件下载时一并托管 dist/blueprints/。

## GitHub Pages 发布

[部署工作流](../.github/workflows/pages.yml) 在推送 main、创建或更新拉取请求以及手动触发时检查类型、构建页面并运行模拟测试。仅 main 分支会部署。构建作业使用只读代码权限，部署作业使用 Pages 和身份令牌写入权限。

运行 `npm run pages` 可重建专用输出目录 `_site/`，包含游戏首页、蓝图 JSON 与 `guide/` 图文手册。运行 `python3 -m http.server 8080 --bind 127.0.0.1 --directory _site` 可在本机预览。切勿把手写文件放入该生成目录。

## 项目结构

- src/sim.ts 负责固定步模拟、数据类型与蓝图校验。src/plans.ts 与 src/complex.ts 定义原有九张蓝图，src/mega.ts 生成四座巨型工厂，src/continent.ts 生成三张万格连通蓝图，tools/warm.mjs 在构建时用同一模拟器生成开场快照，src/expand.ts 在沙盒中寻找空位。src/career.ts 负责建造成本、研发判定和六张拓荒施工图，src/progression.ts 负责界面和物流分析。
- tests/networks.mjs 检查 4、2、4、3 路重分配和缺电恢复。tests/linked.mjs 在浏览器里运行真实 Worker，检查交接计数与落盘的完整状态。tests/transfers.mjs 用串行成功收货事件独立核对四路交接与 1,200 步后的世界。tests/continent-perf.mjs 从相同存档对照游戏版本。涉及 dist/.cache 的测试请先运行 npm run build。
- src/partition.ts 做依赖分析、二进制打包和结果合并，src/worker.ts 为独立计算入口，src/pool.ts 管理生命周期与回退，src/atlas.ts 绘制分区地图。tools/build.mjs 将 Worker 打包进 Blob，无需单独提供脚本文件。
- tests/zones.mjs 对照多路计算与原串行算法，检查 32,768 格压力线、三阶订单和吞吐。tests/scale.mjs 在真实浏览器中选择线程数、读回 IndexedDB 做完整状态对照。tests/max.mjs 通过蓝图导入测试满载的浏览器保存与重开。
- src/view.ts、src/art.ts 负责画面和相机。src/hud.ts、src/icons.ts、src/style.css 和 src/app.ts 负责操作与界面。src/tour.ts 管理导览，src/session.ts 管理工厂进度。
- art/ 已含运行所需的 PNG。tools/models.py 可在项目根目录用 Blender 5.2 命令行重新渲染基础资产。先运行 blender -b --factory-startup -P tools/models.py，再运行 blender -b --factory-startup -P tools/logistics.py 生成 V1.2 新资产。请勿在有未保存工作的交互场景里运行。
- tests/sim.mjs 检查九张蓝图、产能、订单、恢复、非法输入、追加、背压、低电与物料守恒。tests/logistics.mjs 跟踪建材、消耗、存储和两条桥面，验证九项研发与通关。tests/browser.mjs 覆盖鼠标、键盘、模拟触控和多视窗。tests/progression.mjs 通过控制浏览器帧时钟，回放科技、建造与迁移流程。测试读取构建后的 dist/index.html。
- 生成 PDF 可执行 npm run manual。需先安装 Playwright Chromium 并备有中文字体。本机排版使用苹方。需要更新实机截图时先执行 node tools/capture.mjs。
- npm run movie 会用 Playwright Chromium 与 FFmpeg 录制 40 秒无声导览到 dist/demo.mp4。需安装带 libx264 的 FFmpeg。演示视频可从版本下载页获取。
