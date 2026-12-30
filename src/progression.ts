import {
  costs,
  goals,
  stages,
  tasks,
  techs,
  researchBlock,
  unlocked,
  getTech,
  quote,
  amount,
} from './career.ts'
import {
  type Factory,
  itemNames,
  items,
  getN,
  kinds,
  names,
  energy,
  HZ,
  inventory,
  at,
  dirs,
  next,
  type Item,
  type Cell,
} from './sim.ts'
import { guides } from './plans.ts'
import { icon } from './icons.ts'
import { pic } from './art.ts'

const stockItems: Item[] = ['plate', 'foil', 'gear', 'board', 'battery']
function balance(s: Factory) {
  return (
    '<div class="wallet">' +
    stockItems.map((i) => `<span>${pic(i)}${itemNames[i]} <b>${getN(s.w.bank, i)}</b></span>`).join('') +
    '</div>'
  )
}
export function planning(s: Factory, tab: string, flash = '') {
  const w = s.w,
    career = w.career,
    l = w.level
  const unlockedN = w.tech.length
  const title = career
    ? `<div class="plannerTop"><div><strong>${l < 4 ? '0' + (l + 1) + ' / 04　' + goals[l] : '全部订单达成'}</strong><p>${tasks[l]}</p></div><b>${unlockedN} / 9</b></div>${balance(s)}`
    : `<div class="plannerTop"><div><strong>拓荒计划</strong><p>沙盒中科技全部开放。进入独立挑战，从 58 块铁板起步，研发并稳定交付芯片。</p></div><button class="primary" data-do="load-career">进入挑战 ${icon('right', 15)}</button></div>`
  const tabs =
    '<div class="options plannerTabs">' +
    [
      ['tech', '科技树'],
      ['sites', '参考施工'],
      ['prices', '建造成本'],
    ]
      .map(([a, b]) => `<button data-do="${a}" class="${a === tab ? 'active' : ''}">${b}</button>`)
      .join('') +
    '</div>'
  let body = ''
  if (tab === 'tech') {
    body = `<div id="tree"><svg id="branches" aria-hidden="true"></svg>${techs
      .map((t, i) => {
        const learned = unlocked(s, t),
          why = researchBlock(s, t)
        return `<button id="node-${t.id}" data-do="learn-${t.id}" class="node ${learned ? 'known' : why ? 'blocked' : 'open'}" ${why ? 'disabled' : ''}>
      <span class="nodeName">${pic(t.image)}<strong>${t.title}</strong>${icon(learned ? 'check' : why ? 'lock' : 'plus', 16)}</span>
      <span class="reveals">${[...t.tools.map((k) => names[k]), ...t.recipes.map((r) => itemNames[r])].join(' · ')}</span>
      <span class="price">${amount(t.cost)}</span>
      <span class="condition">${learned ? (career ? '已研发' : '沙盒已开放') : (why.startsWith('前置') ? '尚未解锁' : why) || '点击消耗物资研发'}</span>
      <span class="depends">${t.parents.length ? '前置 ' + t.parents.map((id) => getTech(id).title).join('、') : '初始分支'}</span>
     </button>`
      })
      .join(
        '',
      )}</div><p class="fine">科技跟随挑战存档。研发和施工从货运站交付的物资中扣款。撤销会回到上次编辑之前的整厂进度。</p>`
  } else if (tab === 'sites') {
    body =
      `<p>可手动建造，或按以下图纸改建。施工时拆除全厂并退回原建材，沿用矿点、科技和订单，清空在途货物及仓库。可撤销。</p>` +
      guides
        .map((tiles, i) => {
          const q = quote(s, tiles)
          return `<div class="site ${i === Math.min(3, l) ? 'current' : ''}"><canvas data-plan="${i}"></canvas><div><strong>0${i + 1}　${stages[i]}</strong>
      <p>${['双金属板入库，供研发与施工', '交付齿轮和铜板，铁板需另行补货', '电路板入库，备足铜板再封装', '配套光伏，理论 50 枚芯片 / 分', '支线 · 为伺服控制研发交付电池', '支线 · 双层跨线与三路总装，超载降速'][i]}</p>
      <div>${amount(q.price)}</div></div><button class="${!q.why ? 'primary' : ''}" data-do="quote-${i}" ${q.why ? 'disabled' : ''}>${q.why || '预览施工'}</button></div>`
        })
        .join('')
  } else {
    body =
      '<p>每台设备按表中价格一次扣款。传送带逐格计费，拆除退回全部建材。地块为 17 × 17，电网供给最高 60 MW。沙盒建造免费。</p><table><tr><th>设备</th><th>建材</th><th>用电</th></tr>' +
      kinds
        .map(
          (k) =>
            `<tr><td>${pic(k)}${names[k]}</td><td>${amount(costs[k])}</td><td>${k === 'sun' ? '+36' : energy[k]} MW</td></tr>`,
        )
        .join('') +
      '</table>'
  }
  return title + tabs + (flash ? '<div class="flash">' + flash + '</div>' : '') + body
}
export function connect(s: Factory) {
  const el = document.getElementById('branches')
  if (!el || el.clientWidth < 580) return
  const rect = el.getBoundingClientRect()
  let paths = ''
  for (const node of techs)
    for (const p of node.parents) {
      const a = document.getElementById('node-' + p)!.getBoundingClientRect(),
        b = document.getElementById('node-' + node.id)!.getBoundingClientRect()
      let x = a.left + a.width / 2 - rect.x,
        y = a.bottom - rect.y,
        w = b.left + b.width / 2 - rect.x,
        z = b.top - rect.y
      let path =
        'M' + x + ',' + y + ' C' + x + ',' + (y + 22) + ' ' + w + ',' + (z - 22) + ' ' + w + ',' + z
      if (a.top === b.top)
        path = 'M' + (a.right - rect.x) + ',' + (y - a.height / 2) + ' H' + (b.left - rect.x)
      const color = unlocked(s, getTech(p)) ? '#4edcb2' : '#506071'
      paths += '<path d="' + path + '" fill="none" stroke="' + color + '" stroke-width="1.7"/>'
    }
  el.innerHTML = paths
}
export function quotePanel(s: Factory, i: number) {
  const q = quote(s, guides[i])
  return `<div class="bluePreview"><canvas data-plan="${i}"></canvas></div>
 <h3>改建为「${stages[i]}」</h3><p>拆除当前 ${s.w.tiles.length} 格，重新铺设 ${guides[i].length} 格。原仓储与在制品会清空，建材全额返还。此步可用 Z 撤销。</p>
 <p>返还　${amount(q.refund)}<br>扣除　${amount(q.price)}<br>余量　${amount(q.after)}</p><div class="options"><button data-do="sites">返回</button><button class="primary" data-do="construct-${i}" ${q.why ? 'disabled' : ''}>${q.why || '确认施工'}</button></div>`
}
export function diagnostics(s: Factory, c: Cell) {
  if (c.off) return '设备已停机'
  const state = s.status(c),
    dest = s.grid.get(next(c, c.d))
  if (state === '出口堵塞' || state === '满仓' || state === '等待出库') {
    if (c.k === 'fork' || c.k === 'bridge') return '检查两个出口的方向和剩余容量'
    return dest
      ? dest.off
        ? '下游已停机'
        : '检查下游' + names[dest.k] + '的配方、入口或容量'
      : '出口没有接收设备'
  }
  if (state === '供电不足') return '增加光伏或关闭空闲设备'
  if (c.k === 'store') return '混合库存 ' + inventory(c) + ' / 32，保留 ' + (c.reserve || 0) + ' 件'
  if (c.k === 'arm' && !c.out) {
    const n = s.grid.get(next(c, (c.d + 2) % 4))
    return n
      ? '后方取料点为' + names[n.k] + (c.filter ? '，只取' + itemNames[c.filter] : '')
      : '正后方缺少取料设备'
  }
  if (state === '等待进料') {
    const r = s.recipe(c)
    const missing =
      c.k === 'kiln'
        ? '矿石'
        : r
          ? items
              .filter((i) => getN(r.req, i) > getN(c.in, i))
              .map((i) => itemNames[i])
              .join('、')
          : '物料'
    const feed = dirs
      .map((_, d) => s.grid.get(next(c, d)))
      .filter(
        (n) =>
          n &&
          (next(n, n.d) === at(c) ||
            (['fork', 'bridge'].includes(n.k) && next(n, (n.d + 1) % 4) === at(c))),
      )
    return (
      '缺少' +
      missing +
      ' · ' +
      (feed.length
        ? '上游 ' + feed.map((n) => names[n!.k] + (n!.off ? '（停机）' : '')).join('、')
        : '检查上游出口朝向')
    )
  }
  return ''
}
export function trend(s: Factory) {
  const goal = s.w.orders[Math.min(s.w.level, s.w.orders.length - 1)].what
  const log = s.w.history[goal] || []
  const bars = Array.from({ length: 30 }, (_, i) =>
    log.reduce((n, [t, c]) => n + (Math.floor((s.w.tick - t) / (2 * HZ)) === 29 - i ? c : 0), 0),
  )
  const peak = Math.max(1, ...bars)
  const stores = s.w.tiles.filter((c) => c.k === 'store')
  const blockers = s.w.tiles.filter((c) => ['满仓', '出口堵塞'].includes(s.status(c)))
  return `<h3>${itemNames[goal]} · 近 60 秒交付　${s.rate(goal)} 件/分</h3><div class="trend">${bars.map((t) => `<span style="height:${Math.max(2, (100 * t) / peak)}%" title="${t} 件"></span>`).join('')}</div>
 <p>每柱代表 2 秒，最高柱 ${peak} 件。仓库总库存 ${stores.reduce((n, c) => n + inventory(c), 0)} / ${stores.length * 32} 件。</p>
 <div class="options"><button data-do="heatStats">${icon('chart')} 查看物流热力图</button>${s.w.career ? '<button data-do="sites">参考施工</button>' : ''}</div>
 ${
   blockers.length
     ? '<h3>当前积压 · ' +
       blockers.length +
       ' 格</h3>' +
       blockers
         .slice(0, 4)
         .map(
           (c) =>
             `<button class="entry jump" data-do="jump-${at(c)}">${pic(c.k)}${names[c.k]} (${c.x}, ${c.y})　${s.status(c)}${icon('right', 14)}</button>`,
         )
         .join('')
     : ''
 }`
}
