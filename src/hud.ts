import { costs, amount, toolTech, recipeTech, unlocked } from './career.ts'
import { trend } from './progression.ts'
import { pic } from './art.ts'
import { icon } from './icons.ts'
import {
  names,
  products,
  productOf,
  kinds,
  info,
  itemNames,
  items,
  energy,
  arrows,
  recipes,
  hasOutput,
  type Item,
  type Kind,
  type Recipe,
  type Cell,
  type Factory,
  getN,
  HZ,
} from './sim.ts'
export const $ = <T extends HTMLElement = HTMLElement>(selector: string) =>
  document.querySelector<T>(selector)!
export const escape = (text: string) =>
  text.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;').replaceAll('"', '&quot;')
export const btn = (id: string, i: string, title: string, label = '', cls = '') =>
  `<button class="${cls}" data-do="${id}" aria-label="${title}" title="${title}">${icon(i)}${label}</button>`
export const goods: Item[] = ['plate', 'foil', 'board', 'chip']
export function layout() {
  $('#hud').innerHTML = `
  <header><div class="brand">${icon('logo', 40)}<div><h1>星轨工厂</h1><small>ORBITAL WORKS</small></div></div>
    <button data-do="stats" id="stats" title="累计产量与货运统计" aria-label="打开生产统计">${goods.map((i) => `<span>${pic(i)}<span class="resName">${itemNames[i]}</span><b id="n-${i}">0</b></span>`).join('')}</button>
    <button data-do="power" id="power" title="电网负载" aria-label="电网负载">${icon('bolt', 18)}<span><b id="mw"></b> <small>MW</small><i class="bar"><i></i></i></span></button>
    <nav>${btn('tech', 'tree', '科技树与拓荒计划 K', '<span>科技树</span>', 'techBtn')}${btn('tour', 'play', '播放万格工厂导览', '<span>演示</span>', 'tourBtn')}${btn('book', 'book', '蓝图库 B', '<span>蓝图库</span>', 'primary')}${btn('save', 'save', '保存进度')}${btn('help', 'help', '玩法指南 H')}${btn('settings', 'settings', '工厂设置')}</nav>
  </header>
  <button id="mission" class="glass" data-do="orders" title="查看订单与生产统计">
    <span class="m-head">${icon('target', 18)}<strong id="scene"></strong>${icon('right', 15)}</span>
    <span class="row"><span id="goal"></span><b id="total"></b></span>
    <span class="bar"><i id="progress"></i></span>
    <span class="row m-foot"><span id="running"></span><span id="rate"></span></span>
  </button>
  <button class="glass" hidden id="careerAction" data-do="sites">参考施工</button>
  <div id="laneLegend" hidden class="glass"></div>
  <div id="heatLegend" hidden class="glass"></div>
  <div id="clock"  class="glass"><span class="elapsed">${icon('time', 16)}<b id="elapsed"></b></span>${btn('pause', 'pause', '暂停或继续 空格')}
    <button data-do="s1">1×</button><button data-do="s2">2×</button><button data-do="s4">4×</button>
    ${btn('audio', 'mute', '音效开关')}</div>
  <div class="views">
    <div class="glass">${btn('heat', 'chart', '物流热力图 V')}${btn('tags', 'tag', '设备标签 T')}${btn('grid', 'grid', '显示网格 G')}</div>
    <div class="glass">${btn('plus', 'plus', '放大视图 +')}${btn('fit', 'fit', '适应全厂 F')}${btn('minus', 'minus', '缩小视图 −')}</div>
  </div>
  <section class="dock">
    <div id="tools" class="glass">
      <div class="toolset">${btn('pick', 'select', '选择与移动 Esc', '<span>选择</span>')}${btn('erase', 'hammer', '拆除 X', '<span>拆除</span>')}</div>
      <div id="builds">${kinds.map((k, i) => `<button data-do="b-${k}" data-build="${k}" aria-label="${names[k]}"><kbd>${'1234567890JL'[i]}</kbd>${pic(k)}<span>${names[k]}</span></button>`).join('')}</div>
      <div class="toolset">${btn('rotate', 'turn', '旋转方向 R', '<span>旋转</span>')}${btn('undo', 'undo', '撤销上一次编辑 Z', '<span>撤销</span>')}</div>
    </div>
    <div class="hints" id="hints"></div>
  </section>
  <div id="navigator" class="glass"><canvas id="radar" title="点击跳转到该位置"></canvas><button data-do="atlas" aria-label="地图与分区调度 M" title="地图与分区调度 M">${icon('map', 17)}<span id="zoneRead">地图导航</span>${icon('right', 14)}</button></div>
  <div id="coords"></div>
  <div id="action" class="glass" hidden></div>`
}
export const recipeHTML = (r: Recipe) =>
  `<div class="recipe">${
    Object.entries(r.req)
      .map(([i, n]) => `<span>${pic(i)}${n} ${itemNames[i as Item]}</span>`)
      .join(' + ') || '自然矿脉'
  }${icon('right', 16)}<span>${pic(r.out)}${itemNames[r.out]}</span></div>`
export function metrics(sim: Factory) {
  const w = sim.w
  return `${trend(sim)}<h3>轨道订单</h3><p>按累计交付量结算。每一阶增加 6 MW 供电。拓荒电网封顶 60 MW。</p>${w.orders.map(({ what, qty }, i) => `<div class="entry ${i === w.level ? 'current' : ''}">${pic(what)}<span>${String(i + 1).padStart(2, '0')}　${itemNames[what]}</span><b>${w.career && i === 3 ? Math.floor(w.streak / HZ) + ' / 120 秒 ≥45 枚/分' : getN(w.sent, what) + ' / ' + qty}</b>${i < w.level ? icon('check') : i === w.level ? '进行中' : '待开启'}</div>`).join('')}
 <h3>物料统计</h3><table><thead><tr><th>物料</th><th>累计生产</th><th>累计交付</th><th>交付 / 分</th></tr></thead><tbody>${items.map((i) => `<tr><td>${pic(i)}${itemNames[i]}</td><td>${getN(w.made, i)}</td><td>${getN(w.sent, i)}</td><td>${sim.rate(i)}</td></tr>`).join('')}</tbody></table><p>速率按最近 60 秒游戏时间统计，开局不足一分钟时按已运行时间折算。</p>`
}
export function powerPanel(sim: Factory) {
  return `<h3>供电满足率　${Math.min(100, Math.floor((sim.power * 100) / Math.max(1, sim.demand)))}%</h3><p>基础电源 24 MW，每阶订单再加 6 MW。光伏阵列全图供电，每座增加 36 MW。拓荒电网总上限 60 MW。需求超过供给时，所有耗电设备按同一比例降速。</p><table><thead><tr><th>设施</th><th>已启用</th><th>供给 / 消耗</th></tr></thead><tbody>${kinds
    .map((k) => {
      const n = sim.w.tiles.filter((c) => c.k === k && !c.off).length
      return `<tr><td>${pic(k)}${names[k]}</td><td>${n}</td><td>${k === 'sun' ? '+' + 36 * n : '−' + n * energy[k]} MW</td></tr>`
    })
    .join('')}</tbody></table><h3>总需求 ${sim.demand} MW　/　供给 ${sim.power} MW</h3>`
}
export function equipment(k: Kind, sim: Factory) {
  return `<strong>${names[k]}</strong><b>${k === 'sun' ? '+36' : energy[k]} MW</b><p>${info[k]}</p>${sim.w.career ? '<div class="costText">' + amount(costs[k]) + (unlocked(sim, toolTech(k)) ? '' : ' · 需研发' + toolTech(k)!.title) + '</div>' : ''}`
}
export function detail(sim: Factory, c: Cell) {
  const r = sim.recipe(c),
    ore = c.k === 'kiln' && !c.in.ore && !c.in.copper && !c.out
  return `<div class="row"><strong>${pic(c.k)}${names[c.k]}</strong>${btn('close', 'cross', '关闭')}</div>
  <p>${info[c.k]}</p><div class="row"><span id="deviceStatus"></span><b>${c.k === 'sun' ? '+36' : energy[c.k]} MW</b></div>
  ${c.k === 'fab' ? `<div class="options recipes">${products.map((i) => `<button data-do="${i}" class="${productOf(c) === i ? 'active' : ''}" ${unlocked(sim, recipeTech(i)) ? '' : 'disabled'}>${pic(i)}${itemNames[i]}</button>`).join('')}</div>` : ''}
  ${c.k === 'arm' || c.k === 'fork' ? `<label class="setting">物料筛选<select data-prop="filter"><option value="">${c.k === 'fork' ? '自动轮换' : '全部物料'}</option>${items.map((i) => `<option value="${i}" ${c.filter === i ? 'selected' : ''}>${itemNames[i]}</option>`).join('')}</select></label>` : ''}
  ${c.k === 'store' ? `<label class="setting">保留件数<select data-prop="reserve">${Array.from({ length: 33 }, (_, i) => `<option value="${i}" ${(c.reserve || 0) === i ? 'selected' : ''}>${i}</option>`).join('')}</select></label><div class="bar"><i id="storage"></i></div>` : ''}
  ${c.k === 'merge' ? `<label class="setting">取料顺序<select data-prop="priority">${['轮流', '优先右侧', '优先后方', '优先左侧'].map((v, i) => `<option value="${i}" ${(c.priority || 0) === i ? 'selected' : ''}>${v}</option>`).join('')}</select></label>` : ''}
  <div id="diagnosis"></div>
  ${r ? `<div id="recipe">${ore ? '等待识别矿种' : recipeHTML(r)}</div><span class="bar"><i id="cycle"></i></span>` : ''}
  <div id="inv"></div>${sim.w.career ? '<small>拆除返还 ' + amount(costs[c.k]) + '</small>' : ''}
  <div class="options">${hasOutput(c.k) ? btn('rotate', 'turn', '旋转输出方向', arrows[c.d]) : ''}${btn('toggle', c.off ? 'play' : 'pause', '启停设备', c.off ? '启动' : '停机')}${btn('remove', 'trash', '拆除设备', '拆除', 'danger')}</div>`
}
export function guide() {
  return `<h3>先看一条生产线</h3><p>点击顶部播放按钮即可观看 40 秒万格工厂导览。导览使用独立工厂，不修改存档。也可以从蓝图库载入「铁板起步线」。蓝色铁矿运入熔炉，铁板进入货运站就算交付。点设备查看库存、方向和工作状态，点左上角看订单。</p>
  <div class="options">${btn('classic', 'play', '经典导览', '经典芯片导览 30s')}${btn('advanced', 'play', '高级导览', '高级产线导览 32s')}${btn('giant', 'play', '巨型工厂', '巨型工厂 32s')}${btn('tour', 'play', '万格工厂', '万格工厂 40s')}</div><h3>大地图与分区</h3><p>沙盒有 513 × 513 格，最多建造 32,768 格设备。在远景上单击可放大。按 P 查看线程分色。黄色菱形标记交界，交接计数只记录实际跨线程的货物，重新分配时清零。按 M 打开地图，选择全境、输入坐标或切换分区。按 F 返回全厂。右下角加减键也可缩放。蓝图库允许把完整工厂和矿点追加到视野附近。所有厂区共享电网和订单。</p><h3>拓荒与研发</h3><p>按 K 进入「拓荒计划」。参考施工会退回建材后按造价重建，可用 Z 撤销。货运站收到的物料计入可用余额，仓库里的货物仍在产线上。末阶要求近一分钟交付至少 45 枚芯片并维持 120 秒。</p>
<h3>立体物流</h3><p>仓库最多收 32 件，保留量是全仓下限。机械臂优先从后方设备夹取成品，筛选后只取指定物料。合流器可优先一侧输入，分流器可指定直行物料。跨线桥让箭头所示的两个方向分别直行。V 键查看热力图。</p>
<h3>自己建厂</h3><ol><li>在蓝图库选「新建工厂」，在矿脉中心放采矿机。选择工具后按 R 旋转，箭头指向出料方向。</li>
  <li>从出口相邻格按住拖动铺带，松开前可拖到接收设备上。贴邻的机器能直接传料。除分流器和传送带的出口侧外，接收端无需指定入口。</li>
  <li>先建熔炉，再接货运站。装配机可切换配方，切换会清空该机缓存。沙盒建造免费，矿脉无限。拆除会丢弃该格在制品，可按 Z 回退到上次编辑前。</li>
  <li>绿灯表示正常，黄灯表示等料、过载或堵塞，红灯表示停机。检查出口、配方和电网。电力不足时增建光伏阵列。</li></ol>
  <h3>加工配方</h3>${(['plate', 'foil', 'gear', 'board', 'coil', 'silicon', 'battery', 'servo', 'chip'] as Item[]).map((i) => `<div class="row">${recipeHTML(recipes[i])}<b>${recipes[i].t / HZ} 秒</b></div>`).join('')}
  <h3>操作</h3><p>选择模式拖动平移，滚轮或双指缩放。建造时按住 Shift 拖动画面。右键或 Esc 取消。方向键移动地图光标，Enter 执行。</p><p>1–9、0 建造　J 合流器　L 跨线桥　X 拆除　Z 撤销　R 旋转　F 居中<br>空格 暂停　T 标签　G 网格　B 蓝图库　H 帮助</p>
  <p>K 研发或开始挑战，V 查看热力图。进入弹窗会暂停。进度自动保存在本浏览器，每个预设独立存档。蓝图 JSON 只含布局、矿脉与目标，不含运行库存。</p>`
}
