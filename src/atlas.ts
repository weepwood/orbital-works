import { type Factory, SECTOR, type Position } from './sim.ts'
import { type View, laneColors } from './view.ts'
import { type Pool } from './pool.ts'
import { btn } from './hud.ts'
export const occupied = (s: Factory) => [...s.sectors.values()].filter((z) => z.indices.length)
export const modeText = (p: Pool) =>
  p.failed ? '单线程回退' : p.workers.length ? p.workers.length + ' 个 Worker' : '主线程'
export function atlas(view: View, p: Pool) {
  const s = view.sim,
    z = occupied(s),
    w = s.w
  const chips = [
    [w.tiles.length, '设备格'],
    [z.length, '生产分区'],
    [p.layout?.networks || 0, '活跃网络'],
    [p.layout?.links || 0, '跨区连接'],
  ]
  const label = p.failed
    ? 'Worker 启动失败或超时，已在主线程继续。'
    : w.career
      ? '拓荒计划固定使用主线程。'
      : p.batches
        ? '最近 ' + p.samples.length + ' 批每步用时 P95 为 ' + p.p95().toFixed(2) + ' ms（含通信）。'
        : '等待下一批计算。'
  return `<div class="counters">${chips.map(([n, k]) => `<div><b>${n}</b>${k}</div>`).join('')}</div>
 <div class="row"><h3>分区导航</h3><div class="options">${btn('zones', 'grid', '分区边界', '分区边界', view.zones ? 'active' : '')}${btn('overview', 'fit', '返回全厂', '全厂')}</div></div>
 <canvas id="chart" aria-label="点击全图聚焦到对应位置"></canvas><p>点击地图放大该处。金框标出当前视野，绿色为货站，蓝色为矿场或全境矿脉，紫色为加工设备。</p>
 <div class="options"><button data-do="scope" ${w.career ? 'disabled' : ''}>${view.sim.w.career ? '拓荒区' : wide ? '切回厂区' : '查看全境'}</button>${z.length ? '<button data-do="zone-back">上一区</button><button data-do="zone-next">下一区</button>' : ''}</div>
 <h3>计算调度　<span id="engine">${modeText(p)}</span></h3>
 <div class="options">${['自动', '主线程', '最多 2 线程', '', '最多 4 线程'].map((label, i) => (label ? `<button data-do="cpu-${i}" class="${i === p.mode ? 'active' : ''}" ${w.career ? 'disabled' : ''}>${label}</button>` : '')).join('')}</div>
 <p>${label} 自动模式下，256 格以上的沙盒可使用最多 4 个 Worker。大型连通网络按空间拆分，交界处按全局顺序交接。</p>
 ${p.workers.length ? `<div class="workers">${p.layout!.parts.map((part, i) => `<span style="color:${laneColors[i]}">W${i + 1}　${part.indices.length} 格</span>`).join('')}</div>` : ''}
 ${p.workers.length ? `<p id="laneStats">拆分 ${p.layout!.split} 个网络　·　${p.layout!.cuts} 条跨线程连接　·　本轮交接 ${p.layout!.moved} 次　·　上批延后结算 ${p.deferred} 次</p><div class="options">${btn('lanes', 'grid', '查看线程分色 P', view.lanes ? '取消分色' : '线程分色 P', view.lanes ? 'active' : '')}${p.layout!.cuts ? btn('seam', 'aim', '定位下一处线程交界', '下一处交界') : ''}</div>` : ''}
 <h3>坐标定位　±${s.boundary}</h3>
 <div class="options coord"><label>X <input type="number" id="xcoord" value="0"></label><label>Y <input type="number" id="ycoord" value="0"></label>${btn('navigate', 'aim', '定位', '定位')}</div>`
}
export let wide = false
export function swap() {
  wide = !wide
}
const maps = new WeakMap<
  HTMLCanvasElement,
  { sim: Factory; signature: string; convert: ((e: MouseEvent) => Position) | undefined }
>()
export function drawMap(el: HTMLCanvasElement, v: View, whole: boolean) {
  const prev = maps.get(el),
    signature = [
      v.sim.revision,
      whole,
      v.width,
      v.height,
      v.cx,
      v.cy,
      v.u,
      el.clientWidth,
      el.clientHeight,
      window.devicePixelRatio,
    ].join(',')
  if (prev && prev.sim === v.sim && prev.signature === signature) return prev.convert
  const convert = paint(el, v, whole)
  maps.set(el, { sim: v.sim, signature, convert })
  return convert
}
function paint(el: HTMLCanvasElement, v: View, whole: boolean) {
  const s = v.sim,
    h = el.clientHeight,
    w = el.clientWidth,
    dpr = Math.min(2, window.devicePixelRatio || 1)
  if (!w || !h) return
  el.width = w * dpr
  el.height = h * dpr
  const c = el.getContext('2d')!
  c.scale(dpr, dpr)
  const cells = whole ? [...s.w.rocks, ...s.w.tiles] : s.w.tiles.length ? s.w.tiles : s.w.rocks.slice(0, 10)
  let minX = 0,
    maxX = 0,
    minY = 0,
    maxY = 0
  if (whole || !cells.length) {
    maxX = maxY = s.boundary * 2 + 1
    minX = minY = -maxX
  } else {
    minX = minY = Infinity
    maxX = maxY = -Infinity
    for (const t of cells) {
      minX = Math.min(minX, t.x - t.y)
      maxX = Math.max(maxX, t.x - t.y)
      minY = Math.min(minY, t.x + t.y)
      maxY = Math.max(maxY, t.x + t.y)
    }
  }
  const u = Math.min((w - 16) / (maxX - minX + 4), ((h - 16) * Math.sqrt(3)) / (maxY - minY + 4))
  const a = w / 2 - (u * (minX + maxX)) / 2,
    b = h / 2 - (u * (minY + maxY)) / 2 / Math.sqrt(3)
  const point = (x: number, y: number) => [a + (x - y) * u, b + ((x + y) * u) / Math.sqrt(3)] as const
  const limit = s.boundary + 0.5
  c.beginPath()
  for (const [x, y] of [
    [-limit, -limit],
    [limit, -limit],
    [limit, limit],
    [-limit, limit],
  ])
    c.lineTo(...point(x, y))
  c.closePath()
  c.fillStyle = '#101f2e'
  c.fill()
  c.strokeStyle = '#47708b'
  c.stroke()
  c.clip()
  c.strokeStyle = '#294254'
  c.lineWidth = 0.7
  c.beginPath()
  for (let i = -256.5; i <= 256; i += SECTOR) {
    c.moveTo(...point(i, -limit))
    c.lineTo(...point(i, limit))
    c.moveTo(...point(-limit, i))
    c.lineTo(...point(limit, i))
  }
  c.stroke()
  for (const t of cells) {
    const [x, y] = point(t.x, t.y)
    const k = 'k' in t ? t.k : 'mine'
    const r = Math.max(k === 'belt' ? 0.65 : 1.25, u * (k === 'belt' ? 0.4 : 0.65))
    c.fillStyle =
      k === 'mine'
        ? '#4dcbff'
        : k === 'hub'
          ? '#54ffb9'
          : k === 'fab' || k === 'lab' || k === 'kiln'
            ? '#d294ff'
            : k === 'belt'
              ? '#7993af'
              : '#f1bd64'
    c.fillRect(x - r, y - r * 0.78, r * 2, r * 1.56)
  }
  const z = u / v.u
  c.strokeStyle = '#ffc351'
  c.lineWidth = 1.5
  const l = Math.max(1, a - v.cx * z),
    top = Math.max(1, b - v.cy * z)
  const right = Math.min(w - 1, a + (v.width - v.cx) * z),
    bottom = Math.min(h - 1, b + (v.height - v.cy) * z)
  if (right > l && bottom > top) c.strokeRect(l, top, right - l, bottom - top)
  return (e: MouseEvent): Position => {
    const box = el.getBoundingClientRect()
    const i = (e.clientX - box.left - a) / u,
      j = ((e.clientY - box.top - b) * Math.sqrt(3)) / u
    return { x: Math.round((i + j) / 2), y: Math.round((j - i) / 2) }
  }
}
