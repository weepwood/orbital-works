import {
  at,
  validate,
  type Design,
  type Deposit,
  type Plan,
  type Kind,
  type Product,
  type Item,
} from './sim.ts'
import type { Scene } from './plans.ts'
// Lay out the rail paths in projected diamond coordinates. Graph generation rejects accidental overlaps.
type Point = [number, number]
function xy([a, b]: Point) {
  if ((a + b) % 2) throw Error('Not a grid point ' + a + ',' + b)
  return { x: (a + b) / 2, y: (b - a) / 2 }
}
const dir = (a: Point, b: Point) => {
  const x = b[0] - a[0],
    y = b[1] - a[1]
  if (!x || Math.abs(x) !== Math.abs(y)) throw Error('Nonlinear link ' + a + ' to ' + b)
  return x > 0 ? (y > 0 ? 0 : 3) : y > 0 ? 1 : 2
}
class Layout {
  b: Design
  constructor(name: string, item: Item) {
    this.b = {
      name,
      v: 2,
      orders: [160, 360, 720].map((qty) => ({ what: item, qty })),
      tiles: [],
      rocks: [],
    }
  }
  put(p: Point, k: Kind, opts: Partial<Plan> = {}) {
    const pos = xy(p)
    if (this.get(p)) throw Error(this.b.name + ' duplicate ' + p + ' ' + k)
    const c = { ...pos, k, d: 0, ...opts }
    this.b.tiles.push(c)
    return c
  }
  get(p: Point) {
    return this.b.tiles.find((t) => at(t) === at(xy(p)))
  }
  ore(p: Point, ore: Deposit['ore']) {
    this.b.rocks.push({ ...xy(p), ore })
    this.put(p, 'mine')
  }
  fab(p: Point, product: Product) {
    this.put(p, 'fab', { product })
  }
  store(p: Point, reserve = 4) {
    this.put(p, 'store', { reserve })
  }
  arm(p: Point, filter?: Item) {
    this.put(p, 'arm', { filter })
  }
  path(...ps: Point[]) {
    for (let i = 0; i < ps.length - 1; i++) {
      const a = ps[i],
        b = ps[i + 1],
        d = dir(a, b)
      for (let j = 0; j < Math.abs(a[0] - b[0]); j++) {
        const p: Point = [a[0] + Math.sign(b[0] - a[0]) * j, a[1] + Math.sign(b[1] - a[1]) * j]
        let cell = this.get(p)
        if (!cell) cell = this.put(p, 'belt')
        if (cell.k === 'belt' && 'wired' in cell) throw Error('double belt ' + this.b.name + ' ' + p)
        if (cell.k === 'fork' || cell.k === 'bridge') {
          if (![cell.d, (cell.d + 1) % 4].includes(d)) throw Error('illegal branch ' + p)
        } else {
          cell.d = d
          Object.assign(cell, { wired: true })
        }
      }
    }
  }
  finish(id: string, desc: string): Scene {
    return { id, b: validate(this.b), desc }
  }
}
function aurora() {
  const l = new Layout('双翼储能港', 'battery')
  l.ore([-11, 1], 'copper')
  l.put([-7, -3], 'kiln')
  l.fab([-4, 0], 'coil')
  l.store([-2, -2])
  l.ore([-11, 5], 'crystal')
  l.fab([-6, 4], 'silicon')
  l.store([-2, 2])
  l.put([0, 0], 'bridge', { d: 3 })
  l.fab([3, 3], 'battery')
  l.fab([3, -3], 'battery')
  l.path([-11, 1], [-7, -3], [-4, 0], [-2, -2], [0, 0], [3, 3])
  l.path([-11, 5], [-8, 2], [-6, 4], [-4, 2], [-3, 3], [0, 0], [3, -3])
  l.ore([-9, -5], 'copper')
  l.put([-6, -8], 'kiln')
  l.fab([-3, -5], 'coil')
  l.store([0, -8])
  l.arm([1, -7])
  l.path([-9, -5], [-6, -8], [-3, -5], [0, -8], [4, -4], [3, -3])
  l.ore([-8, 6], 'crystal')
  l.fab([-1, 5], 'silicon')
  l.store([1, 7])
  l.arm([2, 6])
  l.path([-8, 6], [-5, 9], [-1, 5], [1, 7], [4, 4], [3, 3])
  l.put([6, 0], 'merge')
  l.put([7, -1], 'fork', { d: 3 })
  l.path([3, -3], [6, 0], [7, -1])
  l.path([3, 3], [6, 0])
  l.put([11, -5], 'hub')
  l.put([11, 3], 'hub')
  l.arm([9, -3])
  l.arm([9, 1])
  l.path([7, -1], [11, -5])
  l.path([7, -1], [11, 3])
  l.put([6, -6], 'sun')
  l.put([6, 6], 'sun')
  return l.finish('aurora', '晶硅和线圈在中央跨线，双翼合成电池，四臂接力装船。')
}
function forge() {
  const l = new Layout('星核机械臂总装城', 'servo')
  l.fab([0, 0], 'servo')
  l.ore([-14, -4], 'ore')
  l.put([-10, 0], 'kiln')
  l.fab([-5, -5], 'gear')
  l.store([-3, -3], 2)
  l.arm([-2, -2])
  l.path([-14, -4], [-10, 0], [-5, -5], [0, 0])
  l.ore([-13, 5], 'copper')
  l.put([-9, 1], 'kiln')
  l.fab([-5, 5], 'board')
  l.ore([-15, 7], 'ore')
  l.put([-9, 9], 'kiln')
  l.store([-3, 3], 2)
  l.arm([-2, 2])
  l.path([-13, 5], [-9, 1], [-5, 5], [0, 0])
  l.path([-15, 7], [-11, 11], [-5, 5])
  l.put([0, -2], 'sun')
  l.ore([-3, -5], 'crystal')
  l.fab([1, -9], 'silicon')
  l.fab([5, -5], 'battery')
  l.ore([9, -9], 'copper')
  l.put([13, -5], 'kiln')
  l.fab([9, -1], 'coil')
  l.store([3, -3], 2)
  l.arm([2, -2])
  l.path([-3, -5], [1, -9], [5, -5], [0, 0])
  l.path([9, -9], [13, -5], [9, -1], [5, -5])
  l.store([3, 3], 2)
  l.arm([4, 4])
  l.put([6, 6], 'fork', { d: 3 })
  l.put([12, 0], 'hub')
  l.put([12, 8], 'hub')
  l.path([0, 0], [6, 6], [12, 0])
  l.path([6, 6], [10, 10], [12, 8])
  l.put([-2, 8], 'sun')
  l.put([1, 9], 'sun')
  l.put([4, 10], 'sun')
  return l.finish('forge', '五座矿场同步生产，三条支线供应齿轮、电路板和电池。')
}
function switchyard() {
  const l = new Layout('霓虹分拣环', 'plate')
  l.ore([-13, -3], 'ore')
  l.ore([-13, 3], 'copper')
  l.put([-9, -7], 'kiln')
  l.put([-9, 7], 'kiln')
  l.store([-6, -4])
  l.store([-6, 4])
  l.arm([-5, -3], 'plate')
  l.arm([-5, 3], 'foil')
  l.put([-2, 0], 'merge', { priority: 0 })
  l.path([-13, -3], [-9, -7], [-2, 0])
  l.path([-13, 3], [-9, 7], [-2, 0])
  l.put([2, 0], 'fork', { d: 3, filter: 'plate' })
  l.path([-2, 0], [0, -2], [2, 0])
  for (const v of [-1, 1]) {
    const p = (x: number, y: number): Point => [x, y * v]
    l.put(p(6, 4), 'fork', { d: v === 1 ? 0 : 2 })
    l.store(p(4, 6), 3)
    l.arm(p(3, 7))
    l.put(p(-3, 5), 'hub')
    l.put(p(13, 3), 'hub')
    l.path([2, 0], p(6, 4), p(1, 9), p(-3, 5))
    l.path(p(6, 4), p(9, 7), p(13, 3))
    l.put(p(8, 2), 'sun')
  }
  return l.finish('sort', '两色金属汇成一条主干，严格分选后，双仓向四站供货。')
}
function lattice() {
  const l = new Layout('日蚀芯片矩阵', 'chip')
  for (const sign of [-1, 1]) {
    const p = (a: number, b: number): Point => [sign * a, sign * b]
    l.ore(p(-15, -3), 'ore')
    l.put(p(-11, -7), 'kiln')
    l.ore(p(-15, 1), 'copper')
    l.put(p(-11, 5), 'kiln')
    l.fab(p(-5, -1), 'board')
    l.path(p(-15, -3), p(-11, -7), p(-5, -1))
    l.path(p(-15, 1), p(-11, 5), p(-5, -1))
    l.ore(p(-5, -9), 'crystal')
    l.store(p(-2, -6), 4)
    l.arm(p(-1, -5))
    l.put(p(0, -4), 'lab')
    l.path(p(-5, -9), p(0, -4))
    l.path(p(-5, -1), p(-4, 0), p(0, -4))
    l.put(p(3, -7), 'fork', { d: sign === 1 ? 3 : 1 })
    l.put(p(6, -10), 'hub')
    l.put(p(6, -4), 'hub')
    l.path(p(0, -4), p(3, -7), p(6, -10))
    l.path(p(3, -7), p(6, -4))
    l.put(p(0, -8), 'sun')
    l.put(p(-6, 6), 'sun')
  }
  return l.finish('lattice', '镜像双厂各自产出芯片，两路芯片分送四座货运站。')
}
export const premium = [aurora(), forge(), switchyard(), lattice()]
