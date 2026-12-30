import { MAX_CELLS } from './sim.ts'
import {
  Factory,
  at,
  inside,
  names,
  itemNames,
  items,
  getN,
  fresh,
  validate,
  productOf,
  type Kind,
  type Item,
  type Bag,
  type Plan,
  type Design,
  type Cell,
  type Product,
} from './sim.ts'
export const costs: Record<Kind, Bag> = {
  mine: { plate: 5 },
  belt: { plate: 1 },
  kiln: { plate: 4 },
  hub: { plate: 3 },
  fab: { plate: 5 },
  lab: { plate: 6, foil: 3, board: 2 },
  sun: { plate: 4, foil: 3 },
  fork: { plate: 2, foil: 1 },
  store: { plate: 4, foil: 2 },
  arm: { plate: 2, gear: 1 },
  bridge: { plate: 3, gear: 1 },
  merge: { plate: 2, foil: 2 },
}
export type Tech = {
  id: string
  title: string
  parents: string[]
  stage: number
  cost: Bag
  tools: Kind[]
  recipes: Product[]
  image: string
}
export const techs: Tech[] = [
  {
    id: 'press',
    title: '精密冲压',
    parents: [],
    stage: 1,
    cost: { plate: 5 },
    tools: ['fab'],
    recipes: ['gear'],
    image: 'gear',
  },
  {
    id: 'grid',
    title: '光伏供能',
    parents: [],
    stage: 1,
    cost: { plate: 3, foil: 2 },
    tools: ['sun'],
    recipes: [],
    image: 'sun',
  },
  {
    id: 'base',
    title: '仓储调度',
    parents: [],
    stage: 1,
    cost: { plate: 3, foil: 2 },
    tools: ['store', 'fork'],
    recipes: [],
    image: 'store',
  },
  {
    id: 'pcb',
    title: '电路装配',
    parents: ['press'],
    stage: 2,
    cost: { gear: 3, foil: 3 },
    tools: [],
    recipes: ['board'],
    image: 'board',
  },
  {
    id: 'chem',
    title: '晶硅绕组',
    parents: ['grid'],
    stage: 1,
    cost: { foil: 4, plate: 3 },
    tools: [],
    recipes: ['coil', 'silicon'],
    image: 'silicon',
  },
  {
    id: 'move',
    title: '立体物流',
    parents: ['base', 'press'],
    stage: 1,
    cost: { gear: 2, plate: 2 },
    tools: ['arm', 'merge', 'bridge'],
    recipes: [],
    image: 'arm',
  },
  {
    id: 'chip',
    title: '芯片封装',
    parents: ['pcb', 'grid'],
    stage: 3,
    cost: { board: 6, foil: 2 },
    tools: ['lab'],
    recipes: [],
    image: 'chip',
  },
  {
    id: 'cell',
    title: '电化学储能',
    parents: ['chem', 'pcb'],
    stage: 2,
    cost: { board: 3, foil: 4 },
    tools: [],
    recipes: ['battery'],
    image: 'battery',
  },
  {
    id: 'servo',
    title: '伺服控制',
    parents: ['cell', 'move'],
    stage: 2,
    cost: { board: 4, gear: 4, battery: 2 },
    tools: [],
    recipes: ['servo'],
    image: 'servo',
  },
]
export const getTech = (id: string) => techs.find((t) => t.id === id)!
export const unlocked = (s: Factory, t?: Tech) => !s.w.career || !t || s.w.tech.includes(t.id)
export const toolTech = (k: Kind) => techs.find((t) => t.tools.includes(k))
export const recipeTech = (r: Product) => techs.find((t) => t.recipes.includes(r))
export function sum(a: Bag, b: Bag, sign = 1) {
  for (const i of items) if (b[i]) a[i] = getN(a, i) + sign * getN(b, i)
  return a
}
export const costOf = (tiles: Plan[]) => tiles.reduce<Bag>((a, c) => sum(a, costs[c.k]), {})
export const amount = (b: Bag) =>
  items
    .filter((i) => getN(b, i) > 0)
    .map((i) => itemNames[i] + ' ×' + b[i])
    .join(' · ') || '无需材料'
export function shortage(bank: Bag, price: Bag) {
  const debt = sum({ ...price }, bank, -1)
  return items.some((i) => getN(debt, i) > 0) ? '缺少 ' + amount(debt) : ''
}
export function researchBlock(s: Factory, t: Tech) {
  if (unlocked(s, t)) return '已解锁'
  const p = t.parents.filter((id) => !unlocked(s, getTech(id)))
  if (p.length) return '前置 ' + p.map((id) => getTech(id).title).join('、')
  if (t.stage > s.w.level) return '完成第 ' + t.stage + ' 阶订单'
  if (getN(s.w.bank, 'plate') + getN(costOf(s.w.tiles), 'plate') - getN(t.cost, 'plate') < 12)
    return '需预留 12 铁板用于重建（含已建）'
  return shortage(s.w.bank, t.cost)
}
export function research(s: Factory, t: Tech) {
  const error = researchBlock(s, t)
  if (error) return error
  sum(s.w.bank, t.cost, -1)
  sum(s.w.invested, t.cost)
  s.w.tech.push(t.id)
  return ''
}
export function allowed(s: Factory, p: Plan) {
  if (!inside(p.x, p.y) || Math.max(Math.abs(p.x), Math.abs(p.y)) > s.boundary) return '超出建造边界'
  if (p.k === 'mine' && !s.veins.has(at(p))) return '采矿机必须建在矿脉中心'
  if (!s.w.career) return ''
  const t = toolTech(p.k)
  if (!unlocked(s, t)) return '请先研究「' + t!.title + '」'
  if (p.k === 'fab') {
    const r = recipeTech(productOf(p))
    if (!unlocked(s, r)) return '请先研究「' + r!.title + '」'
  }
  return ''
}
export function canPlace(s: Factory, p: Plan) {
  return (
    (s.w.tiles.length >= MAX_CELLS ? '设备已达 32,768 格上限' : '') ||
    allowed(s, p) ||
    (s.grid.has(at(p)) ? '该格已有设备' : s.w.career ? shortage(s.w.bank, costs[p.k]) : '')
  )
}
export function build(s: Factory, p: Plan) {
  const why = canPlace(s, p)
  if (why) throw Error(why)
  const c = fresh(p)
  if (s.w.career) sum(s.w.bank, costs[c.k], -1)
  s.grid.set(at(c), c)
  s.w.tiles.push(c)
  s.electricity()
  return c
}
export function discard(s: Factory, c: Cell) {
  if (c.k !== 'hub') sum(s.w.lost, c.in)
  for (const i of [c.out, c.aux]) if (i) s.w.lost[i] = getN(s.w.lost, i) + 1
  c.in = {}
  c.prog = 0
  delete c.out
  delete c.aux
}
export function dismantle(s: Factory, c: Cell) {
  if (s.grid.get(at(c)) !== c) return
  if (s.w.career) sum(s.w.bank, costs[c.k])
  discard(s, c)
  s.grid.delete(at(c))
  s.w.tiles = s.w.tiles.filter((t) => t !== c)
  s.electricity()
}
export const stages = ['双矿起步', '齿轮冲压', '双路电路板', '稳态芯片', '储能试验线', '拓荒伺服车间']
export const goals = ['交付 10 块铁板', '交付 8 枚齿轮', '交付 20 块电路板', '连续 120 秒保持 45 枚芯片/分']
export const tasks = [
  '在参考施工里选择「双矿起步」，或依次手建采矿机、熔炉和货运站。铜板可留作研发。',
  '研究精密冲压，再建齿轮线。趁铜板仍在交付，研究光伏供能、仓储调度。',
  '研究电路装配与光伏供能。铁板或铜板不足时，可切回双矿起步补货。建议留 8 铜板给末阶。',
  '研究芯片封装，并用光伏补电。最近 60 秒交付达到 45 枚后开始计时，低于目标会重计。',
  '全部订单完成。继续研究伺服控制或尝试用更少的设备保持产量。',
]
export function careerDesign(src: Design): Design {
  return {
    v: 2,
    name: '拓荒计划',
    tiles: [],
    rocks: src.rocks.slice(0, 3),
    orders: [
      { what: 'plate', qty: 10 },
      { what: 'gear', qty: 8 },
      { what: 'board', qty: 20 },
      { what: 'chip', qty: 45 },
    ],
  }
}
// Four core and two optional construction layouts. Only existing mineral deposits are available here.
export function stagePlans(base: Design): Plan[][] {
  const iso = (a: number, b: number, k: Kind, d = 0, product?: Product): Plan => ({
    x: (a + b) / 2,
    y: (b - a) / 2,
    k,
    d,
    product,
  })
  const trunk = base.tiles.filter((p) => p.x - p.y < -1)
  const h1 = iso(-1, -1, 'hub'),
    h2 = iso(-1, 1, 'hub')
  const final = base.tiles
    .map((p) => (p.k === 'fork' ? { ...p, k: 'hub' as Kind } : p))
    .filter((p) => p.x - p.y <= 6 && (p.x + p.y <= 0 || p.x - p.y <= 0))
  const cells = final.map((p) => {
    const a = p.x - p.y,
      b = p.x + p.y
    if (a === -1 && b === -1) return h1
    if (a === -1 && b === 1) return iso(a, b, 'fab', 3, 'coil')
    if (a === 0 && b === 0) return { ...iso(a, b, 'store', 3), reserve: 3 }
    if (a === 1 && b === -1) return iso(a, b, 'arm', 3)
    if (a === 1 && b === -5) return iso(a, b, 'fab', 0, 'silicon')
    if (a === 3 && b === -3) return iso(a, b, 'fab', 0, 'battery')
    return p
  })
  return [
    [...trunk, h1, h2],
    [...trunk, iso(-1, -1, 'fab', 0, 'gear'), iso(0, 0, 'belt'), iso(1, 1, 'hub'), h2],
    [
      ...trunk,
      iso(-1, -1, 'belt', 0),
      iso(-1, 1, 'belt', 3),
      iso(0, 0, 'fab', 3, 'board'),
      iso(1, -1, 'belt', 3),
      iso(2, -2, 'hub'),
      iso(0, 6, 'sun'),
    ],
    final,
    cells,
    servoWorkshop(),
  ].map((tiles) => validate({ ...careerDesign(base), tiles }).tiles)
}
export function quote(s: Factory, tiles: Plan[]) {
  const refund = costOf(s.w.tiles),
    price = costOf(tiles),
    bank = sum({ ...s.w.bank }, refund)
  const why = !s.w.career
    ? '仅限拓荒计划'
    : tiles.map((t) => allowed(s, t)).find(Boolean) || shortage(bank, price)
  return { why, price, refund, after: sum(bank, price, -1) }
}
export function construct(s: Factory, tiles: Plan[]) {
  const q = quote(s, tiles)
  if (q.why) return q.why
  for (const c of s.w.tiles) discard(s, c)
  s.w.tiles = tiles.map(fresh)
  s.w.bank = q.after
  s.reindex()
  return ''
}

// Draw each branch on the three permanent veins of the 17×17 plot.
function servoWorkshop(): Plan[] {
  const tiles: Plan[] = []
  const put = (x: number, y: number, k: Kind, d: number, product?: Product) =>
    tiles.push({ x, y, k, d, product })
  const row = (x: number, y: number, n: number, d: number) => {
    for (let j = 0; j < n; j++) put(x + [1, 0, -1, 0][d] * j, y + [0, 1, 0, -1][d] * j, 'belt', d)
  }
  put(-4, 4, 'mine', 3)
  row(-4, 3, 1, 3)
  put(-4, 2, 'kiln', 3)
  row(-4, 1, 1, 3)
  put(-4, 0, 'fork', 3)
  row(-4, -1, 4, 3)
  put(-4, -5, 'fab', 0, 'gear')
  row(-3, -5, 5, 0)
  row(2, -5, 3, 1)
  row(-3, 0, 2, 0)
  put(-1, 0, 'fab', 3, 'board')
  row(-1, -1, 1, 3)
  row(-1, -2, 3, 0)
  put(-2, 6, 'mine', 3)
  put(-2, 5, 'kiln', 3)
  row(-2, 4, 1, 3)
  row(-2, 3, 1, 0)
  put(-1, 3, 'fork', 3)
  row(-1, 2, 2, 3)
  row(0, 3, 3, 0)
  put(3, 3, 'fab', 0, 'coil')
  row(4, 3, 1, 0)
  row(5, 3, 2, 3)
  put(-3, -3, 'mine', 0)
  row(-2, -3, 1, 0)
  put(-1, -3, 'fab', 0, 'silicon')
  row(0, -3, 2, 0)
  // Silicon also crosses the southbound gear line at (2,-3).
  const cross = tiles.find((p) => p.x === 2 && p.y === -3)!
  cross.k = 'bridge'
  cross.d = 0
  row(3, -3, 2, 0)
  row(5, -3, 1, 1)
  put(5, -2, 'bridge', 0)
  row(5, -1, 2, 1)
  put(5, 1, 'fab', 2, 'battery')
  row(4, 1, 2, 2)
  row(2, 1, 3, 3)
  put(2, -2, 'fab', 0, 'servo')
  row(3, -2, 2, 0)
  put(6, -2, 'store', 0)
  put(7, -2, 'arm', 0)
  put(8, -2, 'hub', 0)
  put(-6, -2, 'sun', 0)
  return tiles
}
