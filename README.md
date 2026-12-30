# 星轨工厂 · Orbital Works

[**在线游玩**](https://weepwood.github.io/orbital-works/) · [图文手册](https://weepwood.github.io/orbital-works/guide/) · [离线版与演示视频](https://github.com/weepwood/orbital-works/releases/tag/v2.1.0)

从一条铁板生产线开始，接上铜矿、紫晶和装配机，再用机械臂、仓库与跨线桥把整个工业区串起来。星轨工厂是一款浏览器单人自动化游戏，内置 16 套生产线、自由沙盒和拓荒科技树。

[![双翼星河港运行全景，点击开始游戏](docs/photos/cover.jpg)](https://weepwood.github.io/orbital-works/)

## 第一次进厂

- **看一遍生产过程**　点击顶栏「演示」，40 秒巡览三座工厂。按空格暂停，按 → 前往下一镜，Esc 回到自己的工厂。
- **自己搭一条线**　按 `B` 载入「铁板起步线」。点击设备查看配方和库存，按 `V` 看哪些地方积压。想从有限的材料起步，按 `K` 进入「拓荒计划」。
- **观察大规模物流**　按 `B` 切换到「万象晶格阵」，按 `M` 定位到 `(-3, 21)`，看看两路货物如何越过同一座桥。按 `P` 查看线程分色，按 `F` 回到全景。

## 三座万格工厂

| 工厂 | 设备格 | 生产分区 | 观察重点 |
| --- | ---: | ---: | --- |
| 焰心螺旋城 | 13,935 | 338 | 108 座车间沿同一条螺旋干线逐站卸货 |
| 双翼星河港 | 13,191 | 343 | 两岸货物进入 11 座交换站，机械臂从仓库侧向取货 |
| 万象晶格阵 | 25,932 | 704 | 12 条横向与 12 条纵向干线连接 144 座车间 |

每座工厂都使用一张连通物流网络。远景缓存静态厂房，彩色光点跟随传送带上的实际货物移动。放大后能看到机器、物料和每一处转向。

![万象晶格阵的四个计算区域，黄色标记表示跨线程交界](docs/photos/sectors.jpg)

## 离线游玩与蓝图

下载 [单文件 HTML](https://github.com/weepwood/orbital-works/releases/download/v2.1.0/orbital-works-2.1.0.html)，用浏览器打开即可。需要单独分享生产线时，可下载 [16 套 JSON 蓝图](https://github.com/weepwood/orbital-works/releases/download/v2.1.0/orbital-works-2.1.0-blueprints.zip)，解压后从「蓝图库」导入。

游戏自动保存在浏览器中，在线版与本地文件的进度相互独立。蓝图保留布局、矿点和订单，导入后从零库存运行。切换浏览器或清除站点数据前，请先导出要保留的布局。

## 开发与验证

使用 Node.js 26 和 npm。首次构建会运行模拟器生成大工厂的预热存档。

```sh
git clone https://github.com/weepwood/orbital-works.git
cd orbital-works
npm ci
npm run check
npm run build
npm test
```

直接打开 `dist/index.html` 即可游玩。运行 `npx playwright install chromium` 和 `npm run qa` 可验证浏览器交互、存档与多线程运行。运行 `npm run pages` 会生成 GitHub Pages 站点。

- [操作与开发指南](docs/guide.md) 涵盖建造、科技、蓝图格式、存档、测试和部署。
- [性能与正确性报告](docs/benchmark.md) 记录同存档的版本对比、四路交接次数和测试边界。
- [模拟器](src/sim.ts) 使用每秒 20 步的固定时钟。[任务分配与交接](src/partition.ts) 让单个连通网络可由最多 4 个 Web Worker 协作，浏览器禁用 Worker 时回退到主线程。
- [万格蓝图生成器](src/continent.ts) 定义三座工厂的布局。[渲染器](src/view.ts) 负责 Canvas 2D 等距投影、视野裁剪和远景缓存。
