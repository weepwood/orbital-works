import {
  at,
  validate,
  dirs,
  type Design,
  type Item,
  type Plan,
  type Kind,
  type Deposit,
  type Product,
} from './sim.ts'
import type { Scene } from './plans.ts'

type Point = [number, number]
// Local Cartesian routing with quarter turns. Duplicate cells are illegal except
// for a declared junction or a perpendicular pass that becomes a two-level bridge.
export class City {
  b: Design
  grid = new Map<number, Plan>()
  turn = 0
  ox = 0
  oy = 0
  constructor(name: string, what: Item, scale: number) {
    this.b = { v: 2, name, tiles: [], rocks: [], orders: [2, 5, 10].map((n) => ({ what, qty: n * scale })) }
  }
  base(x: number, y: number, r: number) {
    this.ox = x
    this.oy = y
    this.turn = r
  }
  pos(x: number, y: number) {
    const [a, b] = dirs[this.turn]
    return { x: this.ox + a * x - b * y, y: this.oy + b * x + a * y }
  }
  put(x: number, y: number, k: Kind, extra: Partial<Plan> = {}) {
    const p = this.pos(x, y),
      key = at(p)
    if (this.grid.has(key)) throw Error(this.b.name + ' 重叠 ' + [x, y, k, p.x, p.y, this.grid.get(key)!.k])
    const t = { ...p, k, ...extra, d: ((extra.d || 0) + this.turn) % 4 }
    this.grid.set(key, t)
    this.b.tiles.push(t)
  }
  mine(x: number, y: number, ore: Deposit['ore']) {
    this.put(x, y, 'mine')
    this.b.rocks.push({ ...this.pos(x, y), ore })
  }
  fab(x: number, y: number, product: Product) {
    this.put(x, y, 'fab', { product })
  }
  lift(x: number, y: number, filter: Item, vertical = false) {
    this.put(x, y, 'store', { reserve: 2 })
    this.put(x + (vertical ? 0 : 1), y + (vertical ? 1 : 0), 'arm', { filter })
  }
  path(...ps: Point[]) {
    for (let j = 1; j < ps.length; j++) {
      let [x, y] = ps[j - 1]
      const [u, v] = ps[j],
        dx = Math.sign(u - x),
        dy = Math.sign(v - y)
      if (dx && dy) throw Error('非直线')
      const d = dx === 1 ? 0 : dy === 1 ? 1 : dx === -1 ? 2 : 3,
        world = (d + this.turn) % 4
      while (x !== u || y !== v) {
        const t = this.grid.get(at(this.pos(x, y)))
        if (!t) this.put(x, y, 'belt', { d })
        else if (t.k === 'belt') {
          if (t.d % 2 === world % 2) throw Error('平行重叠 ' + [x, y])
          t.k = 'bridge'
          if ((world + 1) % 4 === t.d) t.d = world
        } else if (t.k === 'fork') {
          if (world !== t.d && world !== (t.d + 1) % 4) throw Error('分叉方向')
        } else if (t.k === 'bridge') throw Error('第三重交叉')
        else t.d = world
        x += dx
        y += dy
      }
    }
  }
  extend(x: number, y: number) {
    const p = this.grid.get(at(this.pos(x, y)))
    if (!p || p.k !== 'hub') throw Error('无端点 ' + x + ',' + y)
    // Replace a local dock with the start of a long-haul conveyor.
    this.b.tiles.splice(this.b.tiles.indexOf(p), 1)
    this.grid.delete(at(p))
  }
  scene(id: string, desc: string): Scene {
    return { id, b: validate(this.b), desc }
  }
}

// A permutation matrix: lane i crosses every transverse conveyor, then pairs
// with lane n−1−i via nested elbows. One crossing holds two independent streams.
function loom(l: City, n: number) {
  const end = 8 + 3 * (n - 1)
  for (let i = 0; i < n; i++) {
    const x = 8 + 3 * i,
      y = 8 + 3 * (n - 1 - i)
    const a = end + 3 * (i + 1),
      b = end + 3 * (n - i)
    l.mine(x, 0, 'copper')
    l.put(x, 2, 'kiln')
    l.fab(x, 4, 'coil')
    l.lift(x, 6, 'coil', true)
    l.mine(0, y, 'crystal')
    l.fab(3, y, 'silicon')
    l.lift(5, y, 'silicon')
    l.fab(a, b, 'battery')
    l.path([x, 0], [x, b], [a, b])
    l.path([0, y], [a, y], [a, b])
    l.put(a + 2, b, 'fork')
    l.put(a + 5, b, 'hub')
    l.put(a + 2, b + 2, 'hub')
    l.path([a, b], [a + 5, b])
    l.path([a + 2, b], [a + 2, b + 2])
    l.put(1 + (i % 3) * 2, 3 + 2 * Math.floor(i / 3), 'sun')
    l.put(2 + i * 2, end + 4, 'sun')
  }
}
function battery() {
  const l = new City('极光织造港', 'battery', 480)
  for (let r = 0; r < 4; r++) {
    const [a, b] = dirs[r]
    l.base(a - b, a + b, r)
    loom(l, 3)
  }
  return l.scene('weave', '四翼交织，48 座跨线桥让线圈和硅片穿过彼此，12 条电池线向 24 座港口发货。')
}
// Six mines -> twin plate merge, board and cell -> servo.
export function servo(l: City) {
  for (const y of [0, 2, 4, 6, 10, 12]) {
    l.mine(0, y, y === 12 ? 'crystal' : y === 6 || y === 10 ? 'copper' : 'ore')
    if (y !== 12) l.put(2, y, 'kiln')
  }
  l.put(5, 0, 'merge')
  l.fab(8, 0, 'gear')
  l.lift(11, 0, 'gear')
  l.path([0, 0], [14, 0], [14, 6])
  l.path([0, 2], [5, 2], [5, 0])
  l.fab(7, 6, 'board')
  l.lift(10, 6, 'board')
  l.path([0, 4], [7, 4], [7, 6])
  l.path([0, 6], [14, 6])
  l.fab(4, 10, 'coil')
  l.fab(4, 12, 'silicon')
  l.fab(8, 10, 'battery')
  l.lift(11, 10, 'battery')
  l.path([0, 10], [14, 10], [14, 6])
  l.path([0, 12], [8, 12], [8, 10])
  l.fab(14, 6, 'servo')
  l.lift(16, 6, 'servo')
  for (const [x, y] of [
    [2, 8],
    [4, 8],
    [9, 3],
    [11, 3],
  ])
    l.put(x, y, 'sun')
}
// Two-sided input rail for every pair of chip packagers.
export function chip(l: City, offset: number) {
  const y = offset
  l.mine(0, y, 'ore')
  l.mine(0, y + 2, 'copper')
  l.mine(0, y + 4, 'crystal')
  l.put(3, y, 'kiln')
  l.put(3, y + 2, 'kiln')
  l.fab(7, y + 2, 'board')
  l.lift(9, y + 2, 'board')
  l.lift(6, y + 4, 'crystal')
  l.put(12, y + 2, 'lab')
  l.path([0, y], [7, y], [7, y + 2])
  l.path([0, y + 2], [12, y + 2])
  l.path([0, y + 4], [12, y + 4], [12, y + 2])
  l.put(10, y, 'sun')
  l.put(12, y, 'sun')
}
function binary(l: City) {
  for (const y of [0, 7]) {
    chip(l, y)
    l.path([12, y + 2], [15, y + 2], [15, 6])
  }
  l.put(15, 6, 'merge')
  l.put(20, 6, 'fork')
  l.put(24, 2, 'hub')
  l.put(24, 10, 'hub')
  l.lift(21, 6, 'chip')
  l.lift(21, 10, 'chip')
  l.path([15, 6], [24, 6], [24, 2])
  l.path([20, 6], [20, 10], [24, 10])
}
function lyra() {
  const l = new City('天琴芯片星阵', 'chip', 800)
  // Twin banks in a staggered chevron. Delivery docks face the central canal.
  for (let i = -2; i <= 2; i++)
    for (const flip of [0, 2]) {
      const sign = flip === 0 ? 1 : -1
      l.base(-sign * (27 + Math.abs(i) * 4), i * 15 - sign * 6, flip)
      binary(l)
    }
  l.base(0, 0, 0)
  for (let i = -2; i <= 2; i++) {
    const x = 3 + Math.abs(i) * 4,
      y = i * 15
    l.extend(-x, y + 4)
    l.extend(x, y + 4)
    l.put(0, y + 4, 'merge')
    l.path([-x, y + 4], [0, y + 4])
    l.path([x, y + 4], [0, y + 4])
    l.put(0, y - 1, 'fork', { d: 2 })
    l.put(-2, y - 1, 'hub')
    l.put(0, y - 6, 'hub')
    l.path([0, y + 4], [0, y - 6])
    l.path([0, y - 1], [-2, y - 1])
  }
  return l.scene('lyra', '两岸 20 条封装线成对合流，五座中央交换站二次汇流，芯片沿运河分送。')
}
function ring(l: City, length: number) {
  servo(l)
  l.put(20, 6, 'fork')
  l.put(20, 11, 'store', { reserve: 1 })
  l.put(20, 12, 'arm', { d: 1 })
  l.put(20 + length, 3, 'hub')
  l.put(20 + length, 14, 'hub')
  l.path([14, 6], [20 + length, 6], [20 + length, 3])
  l.path([20, 6], [20, 14], [20 + length, 14])
}
function helios() {
  const l = new City('日冕总装环', 'servo', 220)
  for (let r = 0; r < 4; r++) {
    const [a, b] = dirs[r]
    l.base(-a * 28 + b * 28, -b * 28 - a * 28, r)
    servo(l)
    // A second bank supplies chips for the mixed trunk. The two diagonals
    // of the pinwheel carry unlike goods into a filtered pair of docks.
    chipAt(l, 25, 0)
    l.put(20, 6, 'merge')
    l.path([14, 6], [20, 6])
    l.path([37, 2], [39, 2], [39, 6], [20, 6])
    l.put(20, 15, 'fork', { d: 0, filter: 'chip' })
    l.path([20, 6], [20, 15])
    l.put(20, 18, 'hub')
    l.path([20, 15], [20, 18])
    l.lift(27, 15, 'chip')
    l.put(36, 12, 'hub')
    l.path([20, 15], [36, 15], [36, 12])
  }
  l.base(-7, -6, 0)
  chip(l, 0)
  l.put(13, 2, 'hub')
  l.path([12, 2], [13, 2])
  chip(l, 7)
  l.put(13, 9, 'hub')
  l.path([12, 9], [13, 9])
  return l.scene('corona', '三路物料总装机械臂组件，混入芯片干线。四角分拣站按品种分送到港。')
}
function chipAt(l: City, x: number, y: number) {
  const { ox, oy, turn } = l
  const p = l.pos(x, y)
  l.base(p.x, p.y, turn)
  chip(l, 0)
  l.base(ox, oy, turn)
}
function capital() {
  const l = new City('群星工业母港', 'servo', 300)
  for (let r = 0; r < 4; r++) {
    const [a, b] = dirs[r]
    const base = (x: number, y: number, t = 0) => l.base(a * x - b * y, b * x + a * y, (r + t) % 4)
    base(1, 1)
    loom(l, 3)
    base(-50, -50)
    ring(l, 5)
    base(-21, -50)
    binary(l)
    base(7, -50)
    ring(l, 6)
    base(0, 0)
    for (const [x, y] of [
      [-25, -47],
      [3, -48],
      [33, -47],
      [-25, -36],
      [3, -40],
      [33, -36],
    ])
      l.extend(x, y)
    // Trunk A joins both outer servo outputs, crosses the chip branch,
    // then mixes them until strict sorting beyond the corner.
    l.put(33, -57, 'merge')
    l.put(43, -57, 'merge')
    l.put(55, -57, 'fork', { filter: 'chip' })
    l.path([-25, -47], [-25, -57], [33, -57])
    l.path([33, -47], [33, -57], [43, -57])
    l.path([3, -48], [3, -54], [43, -54], [43, -57])
    l.path([43, -57], [55, -57])
    l.put(59, -10, 'hub')
    l.put(55, -31, 'hub')
    l.put(59, -28, 'store', { reserve: 3 })
    l.put(59, -27, 'arm', { filter: 'chip' })
    l.path([55, -57], [59, -57], [59, -10])
    l.path([55, -57], [55, -31])
    // Trunk B follows the central loom. An independent chip stream crosses
    // both component lines, turns inland and approaches its dock from behind.
    l.put(31, -33, 'merge')
    l.path([-25, -36], [-25, -33], [31, -33])
    l.path([33, -36], [33, -35], [31, -35], [31, -33])
    l.put(34, -26, 'hub')
    l.path([31, -33], [34, -33], [34, -26])
    l.put(31, -13, 'hub')
    l.path([3, -40], [5, -40], [5, -31], [31, -31], [31, -13])
  }
  return l.scene('capital', '内环储能，外围芯片与机械臂组件同步制造。三种成品共用全图电网，跨区交付。')
}
export const mega = [battery(), lyra(), helios(), capital()]
