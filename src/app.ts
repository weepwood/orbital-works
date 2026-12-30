import { Pool } from './pool.ts'
import { occupied, modeText, atlas, drawMap, wide, swap } from './atlas.ts'
import { planning, connect, quotePanel, diagnostics } from './progression.ts'
import { pioneer, guides } from './plans.ts'
import { inventory, products, productOf, type Product, type Item } from './sim.ts'
import {
  goals,
  tasks,
  toolTech,
  unlocked,
  amount,
  costs,
  build,
  canPlace,
  dismantle,
  discard,
  recipeTech,
  construct,
  quote,
  research,
  researchBlock,
  getTech,
} from './career.ts'
import { pic } from './art.ts'
import { expansion } from './expand.ts'
import { Tour } from './tour.ts'
import { preload } from './art.ts'
import { View, laneColors } from './view.ts'
import { Session } from './session.ts'
import {
  Factory,
  validate,
  at,
  inside,
  itemNames,
  items,
  fresh,
  names,
  kinds,
  arrows,
  getN,
  HZ,
  dirs,
  type Kind,
  type Cell,
  type Position,
  type Design,
  type Plan,
} from './sim.ts'
import { scenes, type Scene } from './plans.ts'
import { icon } from './icons.ts'
import {
  $,
  layout,
  btn,
  detail,
  equipment,
  metrics,
  powerPanel,
  guide,
  recipeHTML,
  goods,
  escape,
} from './hud.ts'

const game = new Session()
const pool = new Pool()
let zoneIndex = -1,
  crossIndex = -1
function navigate(p: Position) {
  const r = game.sim.boundary,
    clamp = (n: number) => Math.max(-r, Math.min(r, Math.round(n)))
  modal.close()
  setTool('pick')
  view.hover = undefined
  const q = { x: clamp(p.x), y: clamp(p.y) }
  view.center(q, Math.min(60, Math.max(24, view.width / 24)))
  text('#coords', 'X ' + q.x + ' / Y ' + q.y)
}
function atlasPage() {
  pool.configure(game.sim)
  show('地图与分区调度', atlas(view, pool))
  const el = $<HTMLCanvasElement>('#chart')
  const convert = drawMap(el, view, wide)
  el.onclick = (e) => {
    if (convert) navigate(convert(e))
  }
}
let tour: Tour | undefined
const canvas = $<HTMLCanvasElement>('#factory'),
  modal = $<HTMLDialogElement>('#modal'),
  panel = $('#panel'),
  file = $<HTMLInputElement>('#file')
const view = new View(canvas, game.sim)
type Tool = 'pick' | 'erase' | Kind
let tool: Tool = 'pick',
  d = 0,
  paused = false,
  speed = 1,
  acc = 0,
  last = 0,
  lastHud = 0,
  oldLevel = 0,
  notice = 0
let pending: Design | undefined, audio: AudioContext | undefined
const by = (s: string) => $<HTMLButtonElement>('[data-do="' + s + '"]')
const text = (s: string, v: string | number) => {
  const el = $(s)
  if (el.textContent !== String(v)) el.textContent = String(v)
}
function toast(m: string) {
  text('#toast', m)
  $('#toast').classList.add('on')
  clearTimeout(notice)
  notice = window.setTimeout(() => $('#toast').classList.remove('on'), 2350)
}
function sound(hz = 530) {
  if (!game.sound) return
  try {
    audio ??= new AudioContext()
    if (audio.state === 'suspended') void audio.resume()
    const o = audio.createOscillator(),
      g = audio.createGain(),
      t = audio.currentTime
    o.type = 'sine'
    o.frequency.setValueAtTime(hz, t)
    o.frequency.exponentialRampToValueAtTime(hz * 0.64, t + 0.065)
    g.gain.setValueAtTime(0.048, t)
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.09)
    o.connect(g)
    g.connect(audio.destination)
    o.start(t)
    o.stop(t + 0.1)
  } catch {
    game.sound = false
  }
}
function clock(seconds: number) {
  const two = (n: number) => String(Math.floor(n)).padStart(2, '0')
  return (
    (seconds >= 3600 ? two(seconds / 3600) + ':' : '') + two((seconds / 60) % 60) + ':' + two(seconds % 60)
  )
}
let resourceSignature = ''
function planPage(tab = 'tech', message = '') {
  show(game.sim.w.career ? '拓荒计划 · 研发中心' : '科技树与拓荒计划', planning(game.sim, tab, message))
  modal.classList.add('large')
  connect(game.sim)
  document.querySelectorAll<HTMLCanvasElement>('[data-plan]').forEach((el) => {
    const sim = new Factory({ ...pioneer.b, tiles: guides[Number(el.dataset.plan)] })
    const thumb = new View(el, sim)
    thumb.size()
    thumb.labels = false
    thumb.u = Math.min(thumb.width / 17, thumb.height / 10)
    thumb.cx = thumb.width * 0.55
    thumb.cy = thumb.height * 0.48
    thumb.draw()
  })
}
function resources() {
  const s = game.sim,
    w = s.w
  const featured: Record<string, Item[]> = {
    helix: ['gear', 'battery', 'chip', 'servo'],
    estuary: ['gear', 'battery', 'chip', 'servo'],
    matrix: ['gear', 'battery', 'chip', 'servo'],
    weave: ['foil', 'coil', 'silicon', 'battery'],
    capital: ['gear', 'battery', 'chip', 'servo'],
    corona: ['gear', 'battery', 'board', 'servo'],
    aurora: ['foil', 'coil', 'silicon', 'battery'],
    forge: ['gear', 'board', 'battery', 'servo'],
    sort: ['ore', 'copper', 'plate', 'foil'],
    drive: ['ore', 'plate', 'gear'],
    ingot: ['ore', 'plate'],
    twin: ['copper', 'foil'],
    pcb: ['plate', 'foil', 'board'],
  }
  const list: Item[] = w.career ? ['plate', 'foil', 'gear', 'board'] : featured[game.current.id] || goods
  if (resourceSignature !== list.join() + w.career) {
    $('#stats').innerHTML = list
      .map((i) => `<span>${pic(i)}<span class="resName">${itemNames[i]}</span><b id="n-${i}">0</b></span>`)
      .join('')
    $('#stats').title = w.career ? '可用建造物资 · 点击查看交付记录' : '累计生产 · 点击查看交付记录'
    resourceSignature = list.join() + w.career
  }
  for (const i of list) {
    const value = getN(w.career ? w.bank : w.made, i)
    text('#n-' + i, value > 9999 ? (value / 10000).toFixed(1) + '万' : value)
  }
  for (const k of kinds) {
    const t = toolTech(k),
      b = by('b-' + k)
    b.classList.toggle('locked', !unlocked(s, t))
  }
  $('#careerAction').hidden = !w.career
  if (w.career)
    text('#careerAction', w.level === 0 ? '参考施工 · 双矿起步' : '科技与施工 · ' + w.tech.length + '/9')
}
function update() {
  const s = game.sim,
    w = s.w
  const o = w.orders[Math.min(w.level, w.orders.length - 1)],
    n = getN(w.sent, o.what)
  const done = w.level >= w.orders.length
  const timed = w.career && w.level >= 3
  text('#scene', w.career ? '拓荒计划 · ' + (done ? '已通关' : '0' + (w.level + 1) + ' / 04') : w.name)
  const compact = view.width < 700
  text(
    '#goal',
    done
      ? compact
        ? '已达成'
        : '订单全部达成'
      : timed
        ? '芯片 ≥45/分'
        : (compact ? '' : '交付') + itemNames[o.what],
  )
  const value = timed ? `<em>${Math.floor(w.streak / HZ)}</em> / 120 s` : `<em>${n}</em> / ${o.qty}`
  if ($('#total').innerHTML !== value) $('#total').innerHTML = value
  $('#progress').style.width = Math.min(100, timed ? w.streak / (1.2 * HZ) : (100 * n) / o.qty) + '%'
  const low = s.demand > s.power
  text(
    '#running',
    paused ? '已暂停' : low ? '供电不足' : !w.tiles.length ? '等待建造' : done ? '持续生产' : '运行中',
  )
  $('#running').style.color = paused || low ? 'var(--gold)' : 'var(--jade)'
  text('#rate', s.rate(o.what) + ' 件/分')
  resources()
  $('#zoneRead').dataset.p95 = pool.p95().toFixed(3)
  $('#zoneRead').dataset.steps = String(w.tick)
  $('#zoneRead').dataset.batches = String(pool.batches)
  $('#zoneRead').dataset.links = String(pool.layout?.cuts || 0)
  $('#zoneRead').dataset.parallel = String(pool.layout?.split || 0)
  $('#zoneRead').dataset.compute = pool.compute.toFixed(3)
  $('#zoneRead').dataset.deferred = String(pool.deferred)
  $('#zoneRead').dataset.moves = String(pool.layout?.moved || 0)
  if (view.lanes && document.getElementById('moved')) text('#moved', '交接 ' + (pool.layout?.moved || 0))
  const big = s.grid.size >= 256
  $('#navigator').classList.toggle('mini', big && !w.career)
  text('#zoneRead', big ? occupied(s).length + ' 区 · ' + modeText(pool) : '地图导航')
  if (big && $('#radar').clientWidth) {
    const el = $<HTMLCanvasElement>('#radar')
    const convert = drawMap(el, view, false)
    el.onclick = (e) => {
      e.stopPropagation()
      if (convert) navigate(convert(e))
    }
  }
  text('#elapsed', clock(w.tick / HZ))
  text('#mw', s.demand + ' / ' + s.power)
  $('#power').classList.toggle('low', low)
  $('#power .bar i').style.width = Math.min(100, (100 * s.demand) / s.power) + '%'
  by('undo').disabled = !game.undo.length
  if (view.selected && !panel.hidden) liveDetail(view.selected)
  if (oldLevel !== w.level) {
    if (w.level > oldLevel) {
      toast(
        done
          ? '全部订单达成 · 可继续扩建'
          : w.career
            ? '订单完成 · 按 K 研发下一阶段'
            : '订单完成 · 电网容量 +6 MW',
      )
      sound(1050)
    }
    oldLevel = w.level
  }
}
function liveDetail(c: Cell) {
  const s = game.sim,
    r = s.recipe(c)
  text('#deviceStatus', s.status(c))
  text('#diagnosis', diagnostics(s, c))
  if (c.k === 'store') $('#storage').style.width = (100 * inventory(c)) / 32 + '%'
  const buf = items
    .filter((i) => getN(c.in, i))
    .map((i) => itemNames[i] + ' × ' + c.in[i])
    .join('、')
  text(
    '#inv',
    (c.k === 'hub' ? '入站记录' : '缓存') +
      '　' +
      (buf || '空') +
      (c.out ? '　待送 ' + itemNames[c.out] : '') +
      (c.aux ? '　下层 ' + itemNames[c.aux] : '') +
      '　累计 ' +
      c.count +
      ' 件　近 10 秒 ' +
      s.flow(c) +
      ' 件',
  )
  if (c.k === 'sun') text('#inv', c.off ? '离线' : '全图供电 · 无需布线')
  if (r) {
    $('#cycle').style.width = (100 * c.prog) / r.t + '%'
    if (c.k === 'kiln') {
      const label = c.out || getN(c.in, 'copper') || getN(c.in, 'ore') ? r.out : ''
      if ($('#recipe').dataset.kind !== label) {
        $('#recipe').dataset.kind = label
        $('#recipe').innerHTML = label ? recipeHTML(r) : '等待识别矿种'
      }
    }
  }
}
function inspect(c?: Cell) {
  view.selected = c
  panel.hidden = !c
  if (!c) return
  panel.innerHTML = detail(game.sim, c)
  panel.style.left = view.pos(c)[0] > view.width * 0.61 && view.width > 699 ? '20px' : 'auto'
  liveDetail(c)
}
function preview() {
  const p = view.hover
  view.ghost = undefined
  view.bad = false
  if (!p || tool === 'pick' || tool === 'erase') return
  view.bad =
    !inside(p.x, p.y) || game.sim.grid.has(at(p)) || (tool === 'mine' && !game.sim.veins.has(at(p)))
  if (inside(p.x, p.y)) {
    view.ghost = planAt(p, tool)
    view.bad = !!canPlace(game.sim, view.ghost)
  }
}
function planAt(p: Position, k: Kind): Plan {
  return { ...p, k, d, ...(k === 'fab' && !unlocked(game.sim, recipeTech('board')) ? { gear: true } : {}) }
}
function setTool(t: Tool) {
  inspect()
  tool = t
  if (tool !== 'pick' && view.u < 20) view.zoom(38 / view.u)
  view.showDirs = tool !== 'pick'
  view.erase = tool === 'erase'
  canvas.classList.toggle('build', view.showDirs)
  view.dirty = true
  preview()
  $('#tooltip').hidden = true
  for (const b of document.querySelectorAll<HTMLButtonElement>('#tools button')) {
    const on = b.dataset.do === (tool === 'pick' || tool === 'erase' ? tool : 'b-' + tool)
    b.classList.toggle('active', on)
    b.setAttribute('aria-pressed', String(on))
  }
  const action = $('#action')
  action.hidden = t === 'pick'
  if (t !== 'pick')
    action.innerHTML =
      (t === 'erase'
        ? '拖动拆除'
        : names[t] +
          '　<b>' +
          arrows[d] +
          '</b>　' +
          (t === 'mine' ? '点矿脉中心' : t === 'belt' ? '拖动铺设' : '点空格建造')) +
      '　' +
      (game.sim.w.career && t !== 'erase' ? '<small>' + amount(costs[t]) + '</small>' : '') +
      btn('pick', 'cross', '取消工具')
  $('#hints').innerHTML =
    t === 'pick'
      ? icon('move', 14) +
        '拖动平移　·　滚轮缩放　·　点击远景放大　·　<b>P</b> 线程分色　·　<b>M</b> 分区地图　·　<b>B</b> 蓝图库'
      : '<b>R</b> 旋转方向　·　<b>Shift</b> + 拖动平移　·　右键取消　·　<b>Z</b> 撤销'
}
function sync() {
  by('pause').innerHTML = icon(paused ? 'play' : 'pause')
  by('pause').classList.toggle('active', paused)
  by('audio').innerHTML = icon(game.sound ? 'sound' : 'mute')
  for (const [id, on] of Object.entries({
    heat: view.heat,
    tags: view.labels,
    grid: view.grid,
    s1: speed === 1,
    s2: speed === 2,
    s4: speed === 4,
    audio: game.sound,
  })) {
    by(id).classList.toggle('active', on)
    by(id).setAttribute('aria-pressed', String(on))
  }
  update()
}
function refresh() {
  pool.reset()
  game.sim.reindex()
  if (!stroke) pool.configure(game.sim)
  view.dirty = true
  preview()
  update()
}
function show(title: string, html: string) {
  if (pool.busy) {
    pool.reset()
    pool.configure(game.sim)
  }
  $('#tooltip').hidden = true
  modal.classList.remove('large', 'library')
  modal.innerHTML = `<div class="row"><h2 id="heading">${escape(title)}</h2>${btn('cancel', 'cross', '关闭')}</div><article>${html}</article>`
  if (!modal.open) modal.showModal()
  modal.scrollTop = 0
  by('cancel').focus()
}
// Thumbnails use the immutable layout. The main world is never cloned here.
function previewLine(el: HTMLCanvasElement, b: Design) {
  const c = el.getContext('2d')!,
    w = (el.width = el.clientWidth * 2),
    h = (el.height = el.clientHeight * 2)
  const sx = b.tiles.map((t) => t.x - t.y),
    sy = b.tiles.map((t) => t.x + t.y)
  const u = Math.min(
    (w - 18) / (Math.max(...sx) - Math.min(...sx)),
    ((h - 12) * Math.sqrt(3)) / (Math.max(...sy) - Math.min(...sy)),
  )
  const x0 = w / 2 - (u * (Math.min(...sx) + Math.max(...sx))) / 2,
    y0 = h / 2 - (u * (Math.min(...sy) + Math.max(...sy))) / (2 * Math.sqrt(3))
  c.fillStyle = '#0b1724'
  c.fillRect(0, 0, w, h)
  b.tiles.forEach((t, i) => {
    const x = x0 + sx[i] * u,
      y = y0 + (sy[i] * u) / Math.sqrt(3)
    const r = t.k === 'belt' ? 0.68 : 1.35
    c.fillStyle =
      t.k === 'belt'
        ? '#41809a'
        : t.k === 'sun'
          ? '#5295d4'
          : t.k === 'hub'
            ? '#3cffba'
            : t.k === 'lab'
              ? '#f483ee'
              : t.k === 'kiln'
                ? '#ff9139'
                : '#91d4f1'
    c.fillRect(x - r, y - r, r * 2, r * 2)
  })
}
function library(append = false) {
  if (append && game.sim.w.career)
    return planPage('sites', '拓荒只允许参考施工或手工搭建，不能追加自带矿点的蓝图。')
  const cards = [
    ...scenes.slice(13, 16),
    ...scenes.slice(9, 13),
    ...scenes.slice(5, 9),
    ...scenes.slice(16),
    ...scenes.slice(0, 5),
  ].filter((s) => !append || s.b.tiles.length)
  show(
    '蓝图库',
    `<div class="options"><button data-do="book" class="${append ? '' : 'active'}">切换工厂</button><button data-do="expand" class="${append ? 'active' : ''}">${game.sim.w.career ? '参考施工' : '追加到当前工厂'}</button><button data-do="load-career">拓荒计划</button></div><p>${append ? '点选后在视野中心附近的空地复制初始产线和配套矿点，共用电网与订单。可按 Z 撤销。' : '点击切换独立存档。下方可导入、导出 JSON 蓝图或重开当前工厂。'}</p>
  <div class="cards">${cards.map((s) => `<button data-do="${append ? 'add' : 'load'}-${s.id}" class="card ${game.current === s ? 'active' : ''}"><canvas id="map-${s.id}" aria-hidden="true"></canvas><strong>${escape(s.b.name)}<small>${append ? '＋ 追加' : game.current === s ? '当前' : game.exists(s.id) ? '继续' : s.id === 'free' ? '沙盒' : s.b.tiles.length + ' 格'}</small></strong><p>${s.desc}</p></button>`).join('')}</div>
  <div class="options">${btn('import', 'import', '导入蓝图', '导入蓝图')}${btn('export', 'export', '导出当前布局', '导出当前布局')}${btn('reset', 'turn', '重开当前工厂', '重开当前工厂')}</div>`,
  )
  modal.classList.add('library')
  for (const s of cards) {
    const target = $<HTMLCanvasElement>('#map-' + s.id)
    if (s.b.tiles.length > 6000) {
      previewLine(target, s.b)
      continue
    }
    const thumb = new View(target, new Factory(s.b))
    thumb.labels = false
    thumb.size()
    const a = Math.max(...s.b.tiles.map((t) => Math.abs(t.x - t.y)), 6),
      b = Math.max(...s.b.tiles.map((t) => Math.abs(t.x + t.y)), 4)
    thumb.u = Math.min(thumb.width / (2 * a + 3), thumb.height / (1.155 * b + 2.4))
    thumb.cx = thumb.width / 2
    thumb.cy = thumb.height / 2 + thumb.u * 0.48
    thumb.draw()
  }
}
function switchTo(scene: Scene, reset = false) {
  clearTimeout(notice)
  $('#toast').classList.remove('on')
  game.save()
  pool.reset()
  zoneIndex = -1
  crossIndex = -1
  view.lanes = false
  game.load(scene, reset)
  pool.configure(game.sim)
  view.heat = false
  view.zones = false
  $('#heatLegend').hidden = true
  view.sim = game.sim
  oldLevel = game.sim.w.level
  view.hover = undefined
  d = 0
  acc = 0
  speed = 1
  paused = false
  view.fit()
  setTool('pick')
  modal.close()
  sync()
  game.save()
  if (scene.id === 'career' && !game.sim.w.tiles.length) planPage('sites')
  if (scene.id === 'free' && !game.sim.w.tiles.length) toast('点击矿脉建造采矿机。按 M 查看全境矿群。')
  else if (reset) toast('已从零库存启动')
}
function exportJSON() {
  const b = game.sim.design()
  const url = URL.createObjectURL(new Blob([JSON.stringify(b, null, 2)], { type: 'application/json' }))
  const a = document.createElement('a')
  a.href = url
  a.download = b.name.replace(/[^a-zA-Z0-9\u4e00-\u9fff_-]/g, '_') + '.json'
  a.click()
  setTimeout(() => URL.revokeObjectURL(url), 2000)
}
file.onchange = async () => {
  const f = file.files?.[0]
  file.value = ''
  if (!f) return
  try {
    if (f.size > 16 * 1024 * 1024) throw Error('文件超过 16 MB')
    pending = validate(JSON.parse(await f.text()))
    show(
      '导入蓝图',
      `<h3>${escape(pending.name)}</h3><p>共 ${pending.tiles.length} 格设备与运输线，${pending.rocks.length} 个矿点。导入后从零库存运行，现有预设工厂不受影响。再次导入会替换上一次的外部蓝图和该槽位进度。</p>
    <div class="options">${btn('book', 'book', '返回', '返回')}${btn('accept', 'check', '确认导入', '确认导入', 'primary')}</div>`,
    )
  } catch (e) {
    show(
      '导入失败',
      '<p>' +
        escape(e instanceof SyntaxError ? '文件不是有效的 JSON' : String(e)) +
        '</p>' +
        btn('book', 'book', '返回蓝图库', '返回蓝图库', 'primary'),
    )
  }
}
function settings() {
  show(
    '工厂设置',
    `<h3>显示与音效</h3><div class="options">${btn('tags', 'tag', '设备标签', '设备标签', view.labels ? 'active' : '')}${btn('grid', 'grid', '地面网格', '地面网格', view.grid ? 'active' : '')}${btn('audio', 'sound', '操作音效', '操作音效', game.sound ? 'active' : '')}</div>
 <h3>当前工厂 · ${escape(game.sim.w.name)}</h3><p>每 8 秒、切换工厂和离开时自动保存到本机浏览器。清理浏览器数据可能丢失进度。蓝图只保留布局、矿点与订单。</p>
 <div class="options">${btn('save', 'save', '保存进度', '保存进度')}${btn('export', 'export', '导出蓝图', '导出蓝图')}${btn('reset', 'turn', '重开当前工厂', '重开当前工厂', 'danger')}</div>
 <h3>星轨工厂　v2.1</h3><p>离线单人 · 沙盒与拓荒 · 513 × 513 沙盒 · 32,768 设备格上限 · 每秒 20 次模拟</p>`,
  )
}
panel.addEventListener('change', (e) => {
  const el = e.target as HTMLSelectElement,
    c = view.selected
  if (!c || !el.dataset.prop) return
  game.checkpoint()
  if (el.dataset.prop === 'filter') {
    if (el.value) c.filter = el.value as Item
    else delete c.filter
  } else if (el.dataset.prop === 'priority') c.priority = Number(el.value)
  else c.reserve = Number(el.value)
  refresh()
  liveDetail(c)
})
function edit(id: string, c: Cell) {
  const prod = products.includes(id as Product)
  if (prod && (c.k !== 'fab' || id === productOf(c) || !unlocked(game.sim, recipeTech(id as Product))))
    return
  game.checkpoint()
  if (id === 'toggle') c.off = !c.off
  if (id === 'remove') dismantle(game.sim, c)
  if (id === 'rotate') c.d = (c.d + 1) % 4
  if (prod) {
    discard(game.sim, c)
    c.product = id as Product
    c.gear = id === 'gear'
  }
  inspect(id === 'remove' ? undefined : c)
  refresh()
}
function action(id: string) {
  if (!id) return
  if (tour) {
    if (id === 'tourHold') tour.toggle()
    if (id === 'tourNext') tour.skip()
    if (id === 'tourClose') {
      tour.close()
      tour = undefined
      $('#hud').inert = false
      panel.inert = false
      canvas.inert = false
      by('tour').focus()
    }
    return
  }
  if (id === 'lanes') {
    pool.configure(game.sim)
    if (!pool.workers.length) {
      toast('当前使用主线程，可在地图面板切换计算方式')
      return
    }
    modal.close()
    view.lanes = !view.lanes
    view.heat = false
    $('#heatLegend').hidden = true
    view.zones = false
    view.dirty = true
    sync()
    return
  }
  if (id === 'seam') {
    const q = pool.layout
    if (q?.cuts) {
      const i = q.crossings[++crossIndex % q.crossings.length]
      navigate(game.sim.w.tiles[i])
      view.lanes = true
      view.dirty = true
    }
    return
  }
  if (id === 'atlas') return atlasPage()
  if (id.startsWith('cpu-')) {
    pool.reset()
    pool.failed = false
    pool.mode = Number(id.slice(4))
    view.lanes = false
    view.dirty = true
    return atlasPage()
  }
  if (id === 'scope') {
    swap()
    return atlasPage()
  }
  if (id === 'zones') {
    view.lanes = false
    view.zones = !view.zones
    view.dirty = true
    modal.close()
    return
  }
  if (id === 'overview') {
    view.fit()
    modal.close()
    return
  }
  if (id === 'navigate')
    return navigate({
      x: Number($<HTMLInputElement>('#xcoord').value) || 0,
      y: Number($<HTMLInputElement>('#ycoord').value) || 0,
    })
  if (id === 'zone-next' || id === 'zone-back') {
    const zones = occupied(game.sim).sort((a, b) => a.y - b.y || a.x - b.x)
    if (!zones.length) return
    zoneIndex =
      ((zoneIndex < 0 && id === 'zone-back' ? 0 : zoneIndex) +
        zones.length +
        (id === 'zone-next' ? 1 : -1)) %
      zones.length
    const z = zones[zoneIndex]
    const t = game.sim.w.tiles[z.indices[Math.floor(z.indices.length / 2)]]
    navigate(t)
    toast('分区 ' + z.x + ' / ' + z.y + '　·　' + z.indices.length + ' 格')
    return
  }
  if (id === 'tour' || id === 'giant' || id === 'classic' || id === 'advanced') {
    if (pool.busy) pool.reset()
    modal.close()
    $('#hud').inert = true
    panel.inert = true
    canvas.inert = true
    tour = new Tour(id === 'classic', id === 'advanced', id === 'giant')
    tour.draw(0)
    return
  }
  if (id !== 'audio') sound()
  if (id.startsWith('b-')) {
    const k = id.slice(2) as Kind,
      t = toolTech(k)
    if (!unlocked(game.sim, t))
      return planPage('tech', '建造' + names[k] + '需要研究「' + t!.title + '」。')
    return setTool(k)
  }
  if (['tech', 'prices', 'sites'].includes(id)) return planPage(id)
  if (id.startsWith('learn-')) {
    const t = getTech(id.slice(6)),
      why = researchBlock(game.sim, t)
    if (why) return planPage('tech', why)
    game.checkpoint()
    research(game.sim, t)
    refresh()
    game.save()
    return planPage('tech', '已完成研究 · ' + t.title)
  }
  if (id.startsWith('quote-')) {
    const i = Number(id.slice(6))
    show('确认改建', quotePanel(game.sim, i))
    const thumb = new View(
      $<HTMLCanvasElement>('[data-plan]'),
      new Factory({ ...pioneer.b, tiles: guides[i] }),
    )
    thumb.labels = false
    thumb.size()
    thumb.u = Math.min(thumb.height / 10, thumb.width / 17)
    thumb.cx = thumb.width * 0.55
    thumb.cy = thumb.height * 0.5
    thumb.draw()
    return
  }
  if (id.startsWith('construct-')) {
    const tiles = guides[Number(id.slice(10))],
      q = quote(game.sim, tiles)
    if (q.why) return planPage('sites', q.why)
    game.checkpoint()
    construct(game.sim, tiles)
    modal.close()
    setTool('pick')
    view.fit()
    refresh()
    game.save()
    toast(paused ? '施工完成 · 点击播放继续' : '施工完成 · 产线已启动')
    return
  }
  if (id.startsWith('jump-')) {
    const t = game.sim.grid.get(Number(id.slice(5)))
    modal.close()
    if (t) {
      setTool('pick')
      inspect(t)
      view.u = Math.max(view.u, 58)
      view.cx = view.width * 0.4 - (t.x - t.y) * view.u
      view.cy = view.height * 0.5 - ((t.x + t.y) * view.u) / Math.sqrt(3)
      view.dirty = true
      panel.style.left = 'auto'
    }
    return
  }
  if (id === 'heat' || id === 'heatStats') {
    modal.close()
    if (view.lanes) {
      view.lanes = false
      view.dirty = true
    }
    view.heat = id === 'heatStats' || !view.heat
    $('#heatLegend').hidden = !view.heat
    $('#heatLegend').innerHTML =
      '<strong>近 10 秒 · 件数</strong><span>● 畅通</span><span>● 低流量</span><span>● 空闲</span><span>● 堵塞或停机</span>' +
      btn('heat', 'cross', '关闭热力图')
    sync()
    return
  }
  if (id.startsWith('add-')) {
    if (game.sim.w.career) return planPage('sites')
    const scene = scenes.find((s) => s.id === id.slice(4))!
    if (game.sim.grid.size + scene.b.tiles.length > 32768) {
      modal.close()
      toast('追加后将超过 32,768 格建造上限')
      return
    }
    const group = expansion(game.sim, scene.b, view.where(view.width / 2, view.height / 2))
    modal.close()
    if (!group) {
      toast('没有足够的连续空地，未追加产线')
      return
    }
    game.checkpoint()
    game.sim.w.tiles.push(...group.tiles)
    game.sim.w.rocks.push(...group.rocks)
    setTool('pick')
    refresh()
    view.fit()
    pool.configure(game.sim)
    toast('已追加 ' + scene.b.name + (game.sim.demand > game.sim.power ? ' · 请增建光伏阵列' : ''))
    return
  }
  if (id.startsWith('load-')) {
    const s = id === 'load-career' ? pioneer : scenes.find((s) => s.id === id.slice(5))!
    if (s === game.current) {
      modal.close()
      view.fit()
      setTool('pick')
      return
    }
    return switchTo(s)
  }
  if (['s1', 's2', 's4'].includes(id)) {
    speed = Number(id[1])
    paused = false
  }
  const c = view.selected
  if (c && ['toggle', 'remove', ...products, 'rotate'].includes(id)) return edit(id, c)
  switch (id) {
    case 'pick':
    case 'erase':
      setTool(id)
      break
    case 'rotate':
      d = (d + 1) % 4
      if (tool === 'pick') toast('下一座设备出料方向 ' + arrows[d])
      setTool(tool)
      break
    case 'undo':
      if (game.undo.length) {
        inspect()
        game.sim.restore(game.undo.pop()!)
        oldLevel = game.sim.w.level
        refresh()
        toast('已回到上次编辑前')
      }
      break
    case 'pause':
      paused = !paused
      if (paused && pool.busy) {
        pool.reset()
        pool.configure(game.sim)
      }
      break
    case 'audio':
      game.sound = !game.sound
      sound()
      break
    case 'plus':
      view.zoom(1.22)
      break
    case 'minus':
      view.zoom(1 / 1.22)
      break
    case 'fit':
      view.fit()
      break
    case 'tags':
      view.labels = !view.labels
      break
    case 'grid':
      view.grid = !view.grid
      view.dirty = true
      break
    case 'close':
      inspect()
      break
    case 'cancel':
      modal.close()
      break
    case 'stats':
    case 'orders':
      show('订单与生产统计', metrics(game.sim))
      break
    case 'power':
      show('电力网络', powerPanel(game.sim))
      break
    case 'help':
      show('玩法指南', guide())
      break
    case 'settings':
      settings()
      break
    case 'save':
      modal.close()
      void game.save().then((ok) => toast(ok ? '已保存至当前浏览器' : '本地存储不可用，请导出蓝图'))
      break
    case 'book':
      library()
      break
    case 'expand':
      library(true)
      break
    case 'export':
      exportJSON()
      break
    case 'import':
      file.click()
      break
    case 'accept':
      if (pending) {
        const scene = game.custom(pending)
        if (scenes.at(-1)!.id === 'custom') scenes.pop()
        scenes.push(scene)
        switchTo(scene, true)
        pending = undefined
      }
      break
    case 'reset':
      show(
        '重开当前工厂',
        `<p>将「${escape(game.current.b.name)}」恢复到最初布局，清空这座工厂的生产进度和编辑记录。其他工厂不变。</p><div class="options">${btn('cancel', 'cross', '取消', '取消')}${btn('confirm', 'turn', '确认重开', '确认重开', 'danger')}</div>`,
      )
      break
    case 'confirm':
      switchTo(game.current, true)
      break
  }
  if (['tags', 'grid', 'audio'].includes(id) && modal.open) settings()
  sync()
}

type Stroke = {
  x: number
  y: number
  startX: number
  startY: number
  mode: Tool
  changed: boolean
  moved: boolean
  prev?: Position
}
let stroke: Stroke | undefined,
  pinch = 0
const pointers = new Map<number, [number, number]>()
function place(p: Position) {
  if (!stroke || !inside(p.x, p.y)) return
  const s = game.sim,
    mode = stroke.mode,
    old = s.grid.get(at(p))
  if (mode === 'pick') return
  const remember = () => {
    if (!stroke!.changed) {
      game.checkpoint()
      stroke!.changed = true
    }
  }
  if (mode === 'erase') {
    if (!old) return
    remember()
    dismantle(s, old)
    refresh()
    return
  }
  if (mode === 'belt' && stroke.prev && stroke.moved) {
    let a = stroke.prev
    while (at(a) !== at(p)) {
      const dx = p.x - a.x,
        dy = p.y - a.y
      const dir = Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? 0 : 2) : dy > 0 ? 1 : 3
      const prev = s.grid.get(at(a))
      if (!prev || prev.k !== 'belt') break
      const q = { x: a.x + dirs[dir][0], y: a.y + dirs[dir][1] },
        node = s.grid.get(at(q))
      const why = node ? '' : canPlace(s, { ...q, k: 'belt', d: dir })
      if (why) {
        toast(why)
        stroke.prev = a
        refresh()
        return
      }
      remember()
      prev.d = dir
      d = dir
      if (node && node.k !== 'belt') {
        stroke.prev = undefined
        refresh()
        return
      }
      if (!node) {
        build(s, { ...q, k: 'belt', d })
      }
      a = q
    }
    stroke.prev = p
    refresh()
    return
  }
  if (old) {
    if (mode === 'belt' && old.k === 'belt') {
      stroke.prev = p
      return
    }
    if (!stroke.moved) toast('这里已有设备，选择后可旋转或拆除')
    return
  }
  if (mode === 'mine' && !s.veins.has(at(p))) {
    toast('请将采矿机放在矿脉标签所在格')
    return
  }
  const plan = planAt(p, mode),
    why = canPlace(s, plan)
  if (why) {
    toast(why)
    return
  }
  remember()
  build(s, plan)
  stroke.prev = p
  refresh()
  sound(320)
}
function hover(x: number, y: number) {
  view.hover = tool === 'pick' || tool === 'erase' ? view.hit(x, y) : view.where(x, y)
  const p = view.hover
  text('#coords', inside(p.x, p.y) ? 'X ' + p.x + '  /  Y ' + p.y : '建造区外')
  preview()
}
function pinchSize() {
  const [a, b] = Array.from(pointers.values())
  return Math.max(1, Math.hypot(a[0] - b[0], a[1] - b[1]))
}
canvas.oncontextmenu = (e) => {
  e.preventDefault()
  setTool('pick')
}
canvas.onpointerdown = (e) => {
  if (e.button === 2) return
  const x = e.clientX,
    y = e.clientY
  canvas.setPointerCapture(e.pointerId)
  pointers.set(e.pointerId, [x, y])
  if (pointers.size > 1) {
    pinch = pinchSize()
    stroke = undefined
    return
  }
  hover(x, y)
  stroke = {
    x,
    y,
    startX: x,
    startY: y,
    mode: e.shiftKey || e.button === 1 ? 'pick' : tool,
    changed: false,
    moved: false,
  }
  if (e.pointerType !== 'touch' && stroke.mode !== 'pick') place(view.hover!)
}
canvas.onpointermove = (e) => {
  const x = e.clientX,
    y = e.clientY
  if (pointers.has(e.pointerId)) pointers.set(e.pointerId, [x, y])
  if (pointers.size > 1) {
    const [a, b] = Array.from(pointers.values()),
      now = pinchSize()
    view.zoom(now / pinch, (a[0] + b[0]) / 2, (a[1] + b[1]) / 2)
    pinch = now
    return
  }
  hover(x, y)
  if (!stroke) return
  const st = stroke
  if (!st.moved && Math.hypot(x - st.x, y - st.y) < 5) return
  if (!st.moved && e.pointerType === 'touch' && (st.mode === 'belt' || st.mode === 'erase'))
    place(view.where(st.x, st.y))
  st.moved = true
  if (st.mode === 'pick') {
    view.cx += x - st.x
    view.cy += y - st.y
    view.dirty = true
  } else if (st.mode === 'belt' || st.mode === 'erase') place(view.hover!)
  st.x = x
  st.y = y
}
canvas.onpointerup = (e) => {
  pointers.delete(e.pointerId)
  if (!stroke) return
  if (!stroke.moved) {
    hover(e.clientX, e.clientY)
    if (stroke.mode === 'pick') {
      if (view.u < 15 && inside(view.hover!.x, view.hover!.y)) navigate(view.hover!)
      else inspect(inside(view.hover!.x, view.hover!.y) ? game.sim.grid.get(at(view.hover!)) : undefined)
    } else if (e.pointerType === 'touch') place(view.hover!)
  }
  if (e.pointerType === 'touch') {
    view.hover = undefined
    preview()
  }
  if (stroke.changed) pool.configure(game.sim)
  stroke = undefined
}
canvas.onpointercancel = (e) => {
  stroke = undefined
  pointers.delete(e.pointerId)
}
canvas.onpointerleave = () => {
  view.hover = undefined
  preview()
  text('#coords', '')
}
canvas.addEventListener(
  'wheel',
  (e) => {
    e.preventDefault()
    view.zoom(Math.exp(-Math.max(-120, Math.min(120, e.deltaY)) * 0.0017), e.clientX, e.clientY)
    hover(e.clientX, e.clientY)
  },
  { passive: false },
)
document.addEventListener('keydown', (e) => {
  if (e.target instanceof HTMLInputElement) return
  if (e.target instanceof HTMLSelectElement && e.key !== 'Escape') return
  if (modal.open || e.altKey || e.metaKey || e.ctrlKey) return
  if (e.key === 'Enter' && e.target instanceof HTMLButtonElement) return
  const k = e.key.toLowerCase()
  if (tour) {
    if (k === 'escape') action('tourClose')
    if (k === ' ') {
      e.preventDefault()
      action('tourHold')
    }
    if (k === 'arrowright') action('tourNext')
    return
  }
  if (k.startsWith('arrow')) {
    e.preventDefault()
    const i = ['arrowright', 'arrowdown', 'arrowleft', 'arrowup'].indexOf(k)
    if (i < 0) return
    const p = view.hover || view.where(view.width / 2, view.height / 2)
    const q = { x: p.x + dirs[i][0], y: p.y + dirs[i][1] }
    if (inside(q.x, q.y)) {
      view.hover = q
      preview()
      canvas.focus()
      const [x, y] = view.pos(q)
      if (x < 40 || x > view.width - 40 || y < 100 || y > view.height - 130) {
        view.cx += view.width / 2 - x
        view.cy += view.height / 2 - y
        view.dirty = true
      }
    }
    return
  }
  if (k === 'enter' && view.hover) {
    if (tool === 'pick')
      inspect(inside(view.hover.x, view.hover.y) ? game.sim.grid.get(at(view.hover)) : undefined)
    else {
      stroke = { x: 0, y: 0, startX: 0, startY: 0, mode: tool, moved: false, changed: false }
      place(view.hover)
      stroke = undefined
    }
    return
  }
  const binding: Record<string, string> = {
    escape: 'pick',
    ' ': 'pause',
    p: 'lanes',
    m: 'atlas',
    k: 'tech',
    v: 'heat',
    j: 'b-merge',
    l: 'b-bridge',
    '0': 'b-arm',
    x: 'erase',
    r: 'rotate',
    z: 'undo',
    f: 'fit',
    t: 'tags',
    g: 'grid',
    b: 'book',
    h: 'help',
    '+': 'plus',
    '=': 'plus',
    '-': 'minus',
  }
  if (kinds[Number(k) - 1]) binding[k] = 'b-' + kinds[Number(k) - 1]
  if (binding[k]) {
    e.preventDefault()
    if (!e.repeat) action(binding[k])
  }
})
function frame(now: number) {
  const dt = Math.min((now - last) / 1000, 0.25)
  last = now
  if (tour && !document.hidden) tour.draw(dt)
  else if (!modal.open && !document.hidden) {
    if (!paused) acc = Math.min(40, acc + dt * HZ * speed)
    const n = Math.floor(acc)
    const parallel = pool.workers.length > 0 && !stroke?.changed
    if (!parallel && !paused && n > 0) {
      if (stroke?.changed) {
        if (pool.workers.length) pool.reset()
        game.sim.run(n)
        acc -= n
      } else acc -= pool.run(game.sim, n)
    }
    if (view.owner !== pool.layout) {
      view.owner = pool.layout
      if (view.lanes) view.dirty = true
    }
    const showLanes = view.lanes && !!pool.workers.length
    const legend = $('#laneLegend')
    legend.hidden = !showLanes
    if (showLanes && legend.dataset.count !== String(pool.workers.length)) {
      legend.dataset.count = String(pool.workers.length)
      legend.innerHTML =
        pool.workers.map((_, i) => `<span style="color:${laneColors[i]}">● W${i + 1}</span>`).join('') +
        '<span id="moved" title="自本次分配以来，跨线程成功运送的件次">交接 0</span>' +
        btn('lanes', 'cross', '关闭线程分色')
    }
    view.draw(Math.min(1, acc))
    if (now - lastHud >= 180) {
      update()
      lastHud = now
    }
    // Dispatch after canvas recording. Replies can be committed while the
    // browser waits for the next presentation deadline.
    if (parallel && !paused && n > 0) acc -= pool.run(game.sim, n)
  }
  requestAnimationFrame(frame)
}
async function start() {
  await Promise.all([preload, game.ready])
  view.sim = game.sim
  pool.configure(game.sim)
  layout()
  view.size()
  oldLevel = game.sim.w.level
  setTool('pick')
  sync()
  $('#load').remove()
  if (game.issue) toast(game.issue)
  window.addEventListener('resize', () => {
    view.size()
    tour?.resize()
    connect(game.sim)
  })
  window.addEventListener('pagehide', () => game.save())
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) {
      if (pool.busy) pool.reset()
      void game.save()
    }
    last = performance.now()
  })
  let warned = false
  window.setInterval(async () => {
    if (!(await game.save()) && !warned) {
      warned = true
      toast('浏览器无法保存进度，请先导出布局。')
    }
  }, 8000)
  document.addEventListener('click', (e) => {
    const t = e.target as Element
    const id = t.closest<HTMLButtonElement>('[data-do]')?.dataset.do
    if (id) action(id)
    else if (t === modal) {
      const b = modal.getBoundingClientRect()
      if (e.clientX < b.left || e.clientX > b.right || e.clientY < b.top || e.clientY > b.bottom)
        modal.close()
    }
  })
  for (const el of document.querySelectorAll<HTMLButtonElement>('[data-build]')) {
    el.onpointerenter = (e) => {
      if (e.pointerType === 'touch') return
      const tip = $('#tooltip'),
        r = el.getBoundingClientRect()
      tip.innerHTML = equipment(el.dataset.build as Kind, game.sim)
      tip.hidden = false
      tip.style.left = Math.max(128, Math.min(innerWidth - 128, r.x + r.width / 2)) + 'px'
    }
    el.onpointerleave = () => ($('#tooltip').hidden = true)
  }
  last = performance.now()
  requestAnimationFrame(frame)
}
start().catch((e) => {
  text('#load', '加载失败，请重新打开文件')
  console.error(e)
})
