// Fixed step deterministic simulator. Screen coordinates never enter this module.
export const HZ = 20,
  LIMIT = 256,
  MAX_CELLS = 32768,
  SECTOR = 16,
  TRANSIT = 13,
  CAP = 3
export const itemNames = {
  ore: '铁矿石',
  copper: '铜矿石',
  crystal: '紫晶',
  plate: '铁板',
  foil: '铜板',
  gear: '齿轮',
  board: '电路板',
  chip: '量子芯片',
  coil: '铜线圈',
  silicon: '硅片',
  battery: '蓄电池',
  servo: '机械臂组件',
}
export type Item = keyof typeof itemNames
export const items = Object.keys(itemNames) as Item[]
export const names = {
  mine: '采矿机',
  belt: '传送带',
  kiln: '熔炉',
  fab: '装配机',
  lab: '封装机',
  fork: '分流器',
  hub: '货运站',
  sun: '光伏阵列',
  store: '仓库',
  arm: '机械臂',
  merge: '合流器',
  bridge: '跨线桥',
}
export type Kind = keyof typeof names
export const kinds = Object.keys(names) as Kind[]
export const info: Record<Kind, string> = {
  mine: '建在矿脉上，自动识别矿种并向箭头方向出矿。',
  belt: '按住拖动铺设，沿途自动转弯。每格一次运送一件货物。',
  kiln: '自动把铁矿石或铜矿石熔成对应金属板。',
  fab: '切换装配配方。切换时放弃本机缓存和待发物。',
  lab: '接收电路板和紫晶，封装为量子芯片。',
  fork: '默认两路轮换，堵塞时旁通。指定物料后严格分流，选中物料直行，其他右转。',
  store: '容量 32 件，混合存储。只输出高于保留总数的部分，设为 32 可暂停出库。可从侧面用机械臂取货。',
  arm: '从正后方的仓库、传送带或生产设备夹取一件，送到正前方。可筛选物料。目标堵塞时保持夹持。',
  merge: '三个入口合并到单出口。轮流取料或优先指定一侧，其他方向补空。',
  bridge: '两个直行通道独立运行。第一箭头为上层，顺时针方向为下层。旋转可调整入口。',
  hub: '接收任意物品，自动发往轨道。只有到站的货物计入订单。',
  sun: '为全图增加 36 MW 电力，无需铺线，可叠加。',
}
export const energy = {
  mine: 5,
  belt: 0,
  kiln: 6,
  fab: 8,
  lab: 10,
  fork: 1,
  hub: 0,
  sun: 0,
  store: 1,
  arm: 2,
  bridge: 0,
  merge: 1,
}
export type Bag = Partial<Record<Item, number>>
export type Position = { x: number; y: number }
export type Deposit = Position & { ore: 'ore' | 'copper' | 'crystal' }
export type Plan = Position & {
  k: Kind
  d: number
  gear?: boolean
  product?: Product
  filter?: Item
  reserve?: number
  priority?: number
}
export const products = ['board', 'gear', 'coil', 'silicon', 'battery', 'servo'] as const
export type Product = (typeof products)[number]
export const productOf = (c: Plan): Product => c.product ?? (c.gear ? 'gear' : 'board')
export const inventory = (c: Cell) => Object.values(c.in).reduce((n, i) => n + i, 0)
export const delay = (k: Kind) => (k === 'merge' ? 8 : k === 'arm' ? 12 : TRANSIT)
export type Cell = Plan & {
  in: Bag
  prog: number
  out?: Item
  from: number
  side: number
  off: boolean
  aux?: Item
  auxProg: number
  wait: number
  traffic: number[]
  count: number
  stamp: number
}
export type Order = { what: Item; qty: number }
export type Design = { v: 1 | 2; name: string; tiles: Plan[]; rocks: Deposit[]; orders: Order[] }
export type World = Omit<Design, 'tiles'> & {
  tiles: Cell[]
  made: Bag
  sent: Bag
  tick: number
  level: number
  history: Partial<Record<Item, [number, number][]>>
  fraction: number
  career: boolean
  bank: Bag
  tech: string[]
  streak: number
  lost: Bag
  consumed: Bag
  invested: Bag
}
export type Recipe = { req: Bag; out: Item; t: number }
export const recipes: Record<Item, Recipe> = {
  ore: { req: {}, out: 'ore', t: 20 },
  copper: { req: {}, out: 'copper', t: 20 },
  crystal: { req: {}, out: 'crystal', t: 24 },
  plate: { req: { ore: 1 }, out: 'plate', t: 20 },
  foil: { req: { copper: 1 }, out: 'foil', t: 20 },
  board: { req: { plate: 1, foil: 1 }, out: 'board', t: 20 },
  gear: { req: { plate: 2 }, out: 'gear', t: 28 },
  coil: { req: { foil: 1 }, out: 'coil', t: 20 },
  silicon: { req: { crystal: 1 }, out: 'silicon', t: 24 },
  battery: { req: { coil: 1, silicon: 1 }, out: 'battery', t: 30 },
  servo: { req: { gear: 1, board: 1, battery: 1 }, out: 'servo', t: 36 },
  chip: { req: { board: 1, crystal: 1 }, out: 'chip', t: 24 },
}
export const dirs = [
  [1, 0],
  [0, 1],
  [-1, 0],
  [0, -1],
]
export const arrows = ['↘', '↙', '↖', '↗']
export const key = (x: number, y: number) => x + 2048 * y
export const at = (p: Position) => key(p.x, p.y)
export const inside = (x: number, y: number) =>
  Number.isInteger(x) && Number.isInteger(y) && Math.abs(x) <= LIMIT && Math.abs(y) <= LIMIT
export const next = (p: Position, d: number) => key(p.x + dirs[d][0], p.y + dirs[d][1])
export const fresh = (p: Plan): Cell => ({
  ...p,
  in: {},
  prog: 0,
  from: (p.d + 2) % 4,
  side: 0,
  off: false,
  count: 0,
  auxProg: 0,
  wait: 0,
  traffic: [],
  stamp: -100,
})
export const getN = (b: Bag, i: Item) => b[i] || 0
function add(b: Bag, i: Item) {
  b[i] = getN(b, i) + 1
}
export const hasOutput = (k: Kind) => k !== 'hub' && k !== 'sun'
export const transit = (k: Kind) => ['belt', 'fork', 'arm', 'merge', 'bridge'].includes(k)
export function validate(j: any): Design {
  if (!j || ![1, 2].includes(j.v) || typeof j.name !== 'string' || !j.name.trim() || j.name.length > 40)
    throw Error('需要名称有效的 v1 或 v2 蓝图文件')
  const array = (a: any, max = MAX_CELLS): any[] => {
    if (!Array.isArray(a) || a.length > max) throw Error('清单长度无效')
    return a
  }
  function position(a: any, seen: Set<number>) {
    if (!a || !inside(a.x, a.y) || seen.has(at(a))) throw Error('格子重复或越界')
    seen.add(at(a))
    return { x: a.x, y: a.y }
  }
  const set = new Set<number>(),
    veins = new Set<number>()
  const rocks = array(j.rocks).map((p) => {
    const xy = position(p, veins)
    if (!['ore', 'copper', 'crystal'].includes(p.ore)) throw Error('无法识别矿脉')
    return { ...xy, ore: p.ore }
  })
  const tiles = array(j.tiles).map((p) => {
    const xy = position(p, set)
    if (!kinds.includes(p.k) || ![0, 1, 2, 3].includes(p.d) || (p.k === 'mine' && !veins.has(at(p))))
      throw Error('设备类型、方向或矿位无效')
    const t: Plan = { ...xy, k: p.k, d: p.d }
    if (p.k === 'fab') {
      if (p.product !== undefined && !products.includes(p.product)) throw Error('无效配方')
      if (p.product) t.product = p.product
      else if (p.gear === true) t.gear = true
    }
    if (p.filter !== undefined) {
      if (!['arm', 'fork'].includes(p.k) || !items.includes(p.filter)) throw Error('无效过滤器')
      t.filter = p.filter
    }
    if (p.k === 'store' && p.reserve !== undefined) {
      if (!Number.isInteger(p.reserve) || p.reserve < 0 || p.reserve > 32) throw Error('保留量越界')
      t.reserve = p.reserve
    }
    if (p.k === 'merge' && p.priority !== undefined) {
      if (![0, 1, 2, 3].includes(p.priority)) throw Error('入口优先级无效')
      t.priority = p.priority
    }
    return t
  })
  const orders = array(j.orders, 12).map((o) => {
    if (!o || !items.includes(o.what) || !Number.isInteger(o.qty) || o.qty < 1 || o.qty > 99999)
      throw Error('订单无效')
    return { what: o.what, qty: o.qty }
  })
  if (!orders.length) throw Error('缺少订单')
  return { v: 2, name: j.name.trim(), tiles, rocks, orders }
}
export type Sector = Position & { indices: number[]; rocks: Deposit[] }
export function sector(p: Position) {
  return { x: Math.floor(p.x / SECTOR), y: Math.floor(p.y / SECTOR) }
}
export type Correction = [number, number, Bag?]
export type Slice = { indices: number[]; total: number; seam: number[]; fixes: Correction[] }
export interface Guard {
  begin(): void
  delay(i: number, pull: boolean): boolean
}
export type Transfer = (source: Cell, target: Cell) => void
export class Factory {
  sectors = new Map<number, Sector>()
  revision = 0
  slice?: Slice
  guard?: Guard
  locate(p: Position) {
    const z = sector(p),
      id = at(z)
    if (!this.sectors.has(id)) this.sectors.set(id, { ...z, indices: [], rocks: [] })
    return this.sectors.get(id)!
  }
  // A slice retains its original cyclic dispatch order even when partitions change.
  startIndex() {
    const a = this.slice
    if (!a) return this.w.tick % (this.w.tiles.length || 1)
    const target = this.w.tick % a.total
    let l = 0,
      r = a.indices.length
    while (l < r) {
      const m = (l + r) >>> 1
      if (a.indices[m] < target) l = m + 1
      else r = m
    }
    return l
  }
  w: World
  grid = new Map<number, Cell>()
  veins = new Map<number, Deposit['ore']>()
  demand = 0
  power = 0
  constructor(design: Design, career = false) {
    const b = validate(design)
    this.w = {
      ...b,
      tiles: b.tiles.map(fresh),
      tick: 0,
      made: {},
      sent: {},
      level: 0,
      history: {},
      fraction: 0,
      career,
      bank: career ? { plate: 58 } : {},
      tech: [],
      streak: 0,
      lost: {},
      consumed: {},
      invested: {},
    }
    this.reindex()
  }
  design(): Design {
    return validate(this.w)
  }
  restore(state: World) {
    validate(state)
    this.w = { ...this.w, ...state, v: 2, tiles: state.tiles.map((t) => ({ ...fresh(t), ...t })) }
    this.reindex()
  }
  reindex() {
    this.revision++
    this.sectors.clear()
    this.grid.clear()
    this.veins.clear()
    for (const p of this.w.rocks) {
      this.veins.set(at(p), p.ore)
      this.locate(p).rocks.push(p)
    }
    this.w.tiles.forEach((p, i) => {
      // Keep transport slots present on every shape, even after JSON restore.
      p.out = p.out
      p.aux = p.aux
      this.grid.set(at(p), p)
      this.locate(p).indices.push(i)
    })
    this.electricity()
  }
  electricity() {
    this.demand = 0
    this.power = 24 + this.w.level * 6
    for (const c of this.w.tiles)
      if (!c.off) {
        this.demand += energy[c.k]
        if (c.k === 'sun') this.power += 36
      }
    if (this.w.career) this.power = Math.min(this.power, 60)
  }
  get boundary() {
    return this.w.career ? 8 : LIMIT
  }
  recipe(c: Cell): Recipe | undefined {
    if (c.k === 'mine') return recipes[this.veins.get(at(c))!]
    if (c.k === 'kiln') return getN(c.in, 'copper') || c.out === 'foil' ? recipes.foil : recipes.plate
    if (c.k === 'fab') return recipes[productOf(c)]
    if (c.k === 'lab') return recipes.chip
  }
  ready(c: Cell, r: Recipe) {
    for (const name in r.req) {
      const i = name as Item
      if (getN(c.in, i) < r.req[i]!) return false
    }
    return true
  }
  status(c: Cell) {
    if (c.off) return '停机'
    if (c.k === 'sun') return '发电中'
    if (c.k === 'hub') return '接收中'
    if (c.k === 'store')
      return inventory(c) >= 32
        ? '满仓'
        : inventory(c) <= (c.reserve || 0)
          ? '保留库存'
          : c.wait
            ? '出库中'
            : '等待出库'
    if ((c.out && (!transit(c.k) || c.prog >= delay(c.k))) || (c.aux && c.auxProg >= TRANSIT))
      return '出口堵塞'
    if (c.k === 'arm' && c.wait) return '回程中'
    if (c.aux) return '运输中'
    if (transit(c.k)) return c.out || this.w.tick - c.stamp < 30 ? '运输中' : '等待进料'
    const r = this.recipe(c)!
    if (!this.ready(c, r)) return '等待进料'
    return this.demand > this.power ? '供电不足' : '生产中'
  }
  receive(c: Cell | undefined, i: Item, from: number) {
    if (!c || c.off) return false
    if (c.k === 'hub') {
      c.count++
      c.stamp = this.w.tick
      add(c.in, i)
      add(this.w.sent, i)
      if (this.w.career) add(this.w.bank, i)
      this.track(c)
      const log = (this.w.history[i] ??= [])
      const last = log.at(-1)
      if (last && last[0] === this.w.tick) last[1]++
      else log.push([this.w.tick, 1])
      if (log.length > HZ * 60) log.shift()
      return true
    }
    if (c.k === 'store') {
      if (inventory(c) >= 32) return false
      add(c.in, i)
      return true
    }
    if (c.k === 'arm') return false // Active pull. Only the arm takes from its rear neighbour.
    if (c.k === 'bridge') {
      const d = (from + 2) % 4
      if (d === (c.d + 1) % 4 && !c.aux) {
        c.aux = i
        c.auxProg = 0
        return true
      }
      if (d !== c.d) return false
    }
    if (transit(c.k)) {
      if (c.k === 'merge' && !this.preferred(c, from)) return false
      if (c.out || from === c.d || (c.k === 'fork' && from === (c.d + 1) % 4)) return false
      c.out = i
      c.prog = 0
      c.from = from
      if (c.k === 'merge') c.side = from
      return true
    }
    if (c.k === 'mine' || c.k === 'sun' || getN(c.in, i) >= CAP) return false
    if (c.k === 'kiln') {
      if (i !== 'ore' && i !== 'copper') return false
      if (getN(c.in, i === 'ore' ? 'copper' : 'ore') || c.out) return false
    } else if (!this.recipe(c)?.req[i]) return false
    add(c.in, i)
    return true
  }
  rate(i: Item) {
    const span = Math.min(60 * HZ, this.w.tick)
    return Math.round(
      ((this.w.history[i] || []).reduce((n, [at, count]) => (at > this.w.tick - span ? n + count : n), 0) *
        60 *
        HZ) /
        Math.max(span, HZ),
    )
  }
  track(c: Cell) {
    c.traffic.push(this.w.tick)
    while (c.traffic[0] <= this.w.tick - 10 * HZ) c.traffic.shift()
  }
  flow(c: Cell) {
    return c.traffic.filter((t) => t > this.w.tick - 10 * HZ).length
  }
  finish(c: Cell) {
    c.stamp = this.w.tick
    c.count++
    this.track(c)
  }
  // Look ahead only at the adjacent ready outputs; do not reserve empty inputs.
  preferred(c: Cell, from: number) {
    const fixed = c.priority ? (c.d + c.priority) % 4 : -1
    const order = [fixed, ...[1, 2, 3, 4].map((i) => (c.side + i) % 4)]
    for (const a of order) {
      if (a < 0 || a === c.d) continue
      if (a === from) return true
      const n = this.grid.get(next(c, a))
      if (!n || n.off) continue
      const aimed = n.d === (a + 2) % 4
      if (n.k === 'bridge' && !aimed && n.aux && n.auxProg >= TRANSIT && (n.d + 1) % 4 === (a + 2) % 4)
        return false
      if (!aimed) continue
      if (n.k === 'fork' && (n.filter ? n.filter !== n.out : n.side === 1)) continue
      if (n.k === 'store' && !n.wait && inventory(n) > (n.reserve || 0)) return false
      if (n.out && (!transit(n.k) || n.prog >= delay(n.k))) return false
    }
    return true
  }
  stock(c: Cell, filter?: Item) {
    if (c.wait || inventory(c) <= (c.reserve || 0)) return
    for (let j = 0; j < items.length; j++) {
      const i = items[(j + c.side) % items.length]
      if ((!filter || filter === i) && getN(c.in, i)) return i
    }
  }
  release(c: Cell, i: Item) {
    c.in[i] = getN(c.in, i) - 1
    c.side = (items.indexOf(i) + 1) % items.length
    c.wait = 8
    this.finish(c)
  }
  pull(c: Cell, observe?: Transfer) {
    const n = this.grid.get(next(c, (c.d + 2) % 4))
    if (!n || n.off) return
    if (n.k === 'store') {
      const i = this.stock(n, c.filter)
      if (!i) return
      this.release(n, i)
      c.out = i
    } else {
      if (
        !['belt', 'mine', 'kiln', 'fab', 'lab'].includes(n.k) ||
        !n.out ||
        (c.filter && c.filter !== n.out) ||
        (n.k === 'belt' && n.prog < TRANSIT)
      )
        return
      c.out = n.out
      n.out = undefined
      n.prog = 0
      if (n.k === 'belt') this.finish(n)
    }
    c.prog = 0
    c.from = (c.d + 2) % 4
    observe?.(n, c)
  }
  // Powered cycles advance together. Each transport cell can release at most once per step.
  step() {
    const w = this.w
    w.tick++
    w.fraction += this.demand ? Math.min(1, this.power / this.demand) : 1
    const run = w.fraction >= 1
    if (run) w.fraction--
    for (const c of w.tiles) {
      if (c.off) continue
      if (transit(c.k)) {
        if (run || energy[c.k] === 0) {
          if (c.wait) c.wait--
          if (c.out && c.prog < delay(c.k)) c.prog++
          if (c.aux && c.auxProg < TRANSIT) c.auxProg++
        }
      } else if (c.k === 'store') {
        if (c.wait && run) c.wait--
      } else if (run && !c.out) {
        const r = this.recipe(c)
        if (r && this.ready(c, r) && ++c.prog >= r.t) {
          for (const name in r.req) {
            const i = name as Item
            c.in[i] = getN(c.in, i) - r.req[i]!
            w.consumed[i] = getN(w.consumed, i) + r.req[i]!
          }
          c.prog = 0
          c.out = r.out
          this.finish(c)
          add(w.made, r.out)
        }
      }
    }
    const g = this.guard
    g?.begin()
    if (run)
      for (let i = 0; i < w.tiles.length; i++) {
        const c = w.tiles[i]
        if (!c.off && c.k === 'arm' && !c.out && !c.wait && !g?.delay(i, true)) this.pull(c)
      }
    const n = w.tiles.length,
      start = this.startIndex()
    for (let j = 0; j < n; j++) {
      const i = (j + start) % n,
        c = w.tiles[i]
      if (c.off) continue
      // Incoming cargo cannot leave a transport cell in its arrival step.
      // A store, however, may forward an item that has just arrived.
      if (
        c.k !== 'store' &&
        !(c.aux && c.auxProg >= TRANSIT) &&
        (!c.out || (c.prog < delay(c.k) && transit(c.k)))
      )
        continue
      if (!g?.delay(i, false)) this.dispatch(c)
    }
    if (!this.slice) this.settle()
  }
  dispatch(c: Cell, observe?: Transfer) {
    const send = (d: number, i: Item) => {
      const dest = this.grid.get(next(c, d))
      if (!this.receive(dest, i, (d + 2) % 4)) return false
      observe?.(c, dest!)
      return true
    }
    if (c.k === 'store') {
      const good = this.stock(c)
      if (good && send(c.d, good)) this.release(c, good)
      return
    }
    if (c.aux && c.auxProg >= TRANSIT && send((c.d + 1) % 4, c.aux)) {
      c.aux = undefined
      c.auxProg = 0
      this.finish(c)
    }
    if (!c.out || (transit(c.k) && c.prog < delay(c.k))) return
    let d = c.k === 'fork' ? (c.d + (c.filter ? Number(c.filter !== c.out) : c.side)) % 4 : c.d
    if (!send(d, c.out)) {
      if (c.k !== 'fork' || c.filter || !send((d = (c.d + 1 - c.side) % 4), c.out)) return
    }
    if (c.k === 'fork') c.side = Number(d === c.d)
    if (c.k === 'arm') c.wait = 6
    if (transit(c.k)) this.finish(c)
    c.out = undefined
    c.prog = 0
  }
  settle() {
    const w = this.w
    const order = w.orders[w.level]
    const final = w.career && w.level === 3
    if (final) w.streak = w.tick >= HZ * 60 && this.rate('chip') >= 45 ? w.streak + 1 : 0
    if (order && (final ? w.streak >= 120 * HZ : getN(w.sent, order.what) >= order.qty)) {
      w.level++
      this.electricity()
    }
  }
  run(n: number) {
    for (let i = 0; i < n; i++) this.step()
  }
}
