import { at, validate, type Design, type Position, type Item, type Kind, type Deposit } from './sim.ts'
type XY = [number, number]
export type Scene = { id: string; b: Design; desc: string }
const map = ([a, b]: XY): Position => ({ x: (a + b) / 2, y: (b - a) / 2 })
function line(
  id: string,
  name: string,
  desc: string,
  what: Item,
  qty: number,
  start: (ops: {
    vein: (p: XY, r: Deposit['ore']) => void
    place: (p: XY, k: Kind, d?: number, gear?: boolean) => void
    road: (...points: XY[]) => void
  }) => void,
): Scene {
  const b: Design = {
    v: 1,
    name,
    tiles: [],
    rocks: [],
    orders: [
      { what, qty },
      { what, qty: qty * 3 },
      { what, qty: qty * 6 },
    ],
  }
  const vein = (p: XY, r: Deposit['ore']) => b.rocks.push({ ...map(p), ore: r })
  const place = (p: XY, k: Kind, d = 0, gear = false) =>
    b.tiles.push({ ...map(p), k, d, ...(gear ? { gear: true } : {}) })
  const road = (...points: XY[]) => {
    const pos = map(points[0])
    for (const p of points.slice(1)) {
      const target = map(p)
      const dx = Math.sign(target.x - pos.x),
        dy = Math.sign(target.y - pos.y)
      if (dx && dy) throw Error('non-axial route')
      const d = dx > 0 ? 0 : dy > 0 ? 1 : dx < 0 ? 2 : 3
      while (at(pos) !== at(target)) {
        const current = b.tiles.find((t) => at(t) === at(pos))
        if (!current) b.tiles.push({ ...pos, k: 'belt', d })
        else if (current.k !== 'fork') current.d = d
        pos.x += dx
        pos.y += dy
      }
    }
  }
  start({ place, vein, road })
  for (const p of [
    [-13, -5, 'copper'],
    [13, -3, 'ore'],
    [8, 10, 'crystal'],
    [-6, -10, 'ore'],
    [-10, 10, 'ore'],
    [11, -9, 'copper'],
    [0, 14, 'copper'],
  ] as const) {
    vein([p[0], p[1]], p[2])
  }
  return { id, desc, b: validate(b) }
}
export const scenes: Scene[] = [
  line(
    'orbital',
    '量子芯片联合线',
    '三种矿物、两级合成，双站轮流交付。',
    'chip',
    120,
    ({ place, vein, road }) => {
      vein([-8, 0], 'ore')
      place([-8, 0], 'mine')
      vein([-8, 4], 'copper')
      place([-8, 4], 'mine')
      vein([0, -6], 'crystal')
      place([0, -6], 'mine')
      place([-4, -4], 'kiln')
      place([-3, 3], 'kiln')
      place([0, 0], 'fab')
      place([3, -3], 'lab')
      place([6, 0], 'fork')
      place([9, 3], 'hub')
      place([3, 3], 'hub')
      place([0, 6], 'sun')
      road([-8, 0], [-4, -4], [0, 0], [3, -3], [6, 0], [9, 3])
      road([-8, 4], [-6, 6], [-3, 3], [0, 0])
      road([0, -6], [3, -3])
      road([6, 0], [3, 3])
    },
  ),
  line(
    'ingot',
    '铁板起步线',
    '跟随一块铁矿石，观察熔炼、转弯和交付。',
    'plate',
    60,
    ({ place, vein, road }) => {
      vein([-6, 2], 'ore')
      place([-6, 2], 'mine')
      place([-1, -3], 'kiln')
      place([5, 3], 'hub')
      road([-6, 2], [-1, -3], [5, 3])
    },
  ),
  line(
    'drive',
    '齿轮加工线',
    '每两块铁板压成一枚齿轮，观察配比如何限制产能。',
    'gear',
    45,
    ({ place, vein, road }) => {
      vein([-7, 1], 'ore')
      place([-7, 1], 'mine')
      place([-3, -3], 'kiln')
      place([2, 2], 'fab', 3, true)
      place([6, -2], 'hub')
      road([-7, 1], [-3, -3], [2, 2], [6, -2])
    },
  ),
  line(
    'pcb',
    '电路板双供料线',
    '铁板与铜板在装配机汇合，每种各需一件。',
    'board',
    80,
    ({ place, vein, road }) => {
      vein([-7, -1], 'ore')
      vein([-7, 3], 'copper')
      place([-7, -1], 'mine')
      place([-7, 3], 'mine')
      place([-4, -4], 'kiln')
      place([-3, 3], 'kiln')
      place([0, 0], 'fab')
      place([6, 0], 'hub')
      place([2, 4], 'sun')
      road([-7, -1], [-4, -4], [0, 0], [3, -3], [6, 0])
      road([-7, 3], [-5, 5], [-3, 3], [0, 0])
    },
  ),
  line(
    'twin',
    '铜板双路分流线',
    '关闭其中一座货运站，观察分流器自动改道。',
    'foil',
    80,
    ({ place, vein, road }) => {
      vein([-7, 1], 'copper')
      place([-7, 1], 'mine')
      place([-3, -3], 'kiln')
      place([1, 1], 'fork', 3)
      place([5, -3], 'hub')
      place([5, 5], 'hub')
      road([-7, 1], [-3, -3], [1, 1], [5, -3])
      road([1, 1], [5, 5])
    },
  ),
  line('free', '新建工厂', '从三条矿脉起步，自由搭建，完成四阶轨道订单。', 'plate', 10, ({ vein }) => {
    vein([-7, -1], 'ore')
    vein([-7, 3], 'copper')
    vein([0, -6], 'crystal')
  }),
]
scenes.at(-1)!.b.orders = [
  { what: 'plate', qty: 10 },
  { what: 'gear', qty: 10 },
  { what: 'board', qty: 20 },
  { what: 'chip', qty: 50 },
]
import { premium } from './complex.ts'
import { careerDesign, stagePlans } from './career.ts'
export const pioneer: Scene = {
  id: 'career',
  b: careerDesign(scenes[0].b),
  desc: '限定 17 × 17 地块，使用交付物研发与施工。',
}
export const guides = stagePlans(scenes[0].b)
scenes.splice(5, 0, ...premium)
import { mega } from './mega.ts'
scenes.splice(9, 0, ...mega)
// Prospection fields around the initial construction plain. Coordinates and
// minerals are deterministic and travel with exported sandbox layouts.
const sandbox = scenes.find((s) => s.id === 'free')!.b
for (let row = -8; row < 8; row++)
  for (let col = -8; col < 8; col++) {
    const x = col * 32 + 16,
      y = row * 32 + 16
    if (Math.max(Math.abs(x), Math.abs(y)) < 68) continue
    for (const [i, ore] of (['ore', 'copper', 'crystal'] as const).entries()) {
      sandbox.rocks.push({ x: x - 4 + 4 * i, y: y + (i === 1 ? 3 : -2), ore })
    }
  }
import { continents } from './continent.ts'
scenes.splice(13, 0, ...continents)
