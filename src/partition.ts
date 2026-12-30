import {
  at,
  next,
  sector,
  hasOutput,
  Factory,
  type Cell,
  type Transfer,
  type Correction,
  type Guard,
  type Slice,
  type Bag,
  items,
  getN,
  type Item,
  type World,
  HZ,
} from './sim.ts'

// Empty sectors cost nothing. Build local components first, then join dependencies
// across sector borders. Both directions matter because arms pull and splitters turn.
export function partition(s: Factory, limit = 4) {
  const cells = s.w.tiles
  const parent = Int32Array.from(cells, (_, i) => i),
    lookup = new Map<number, number>()
  const root = (i: number) => {
    while (i !== parent[i]) i = parent[i] = parent[parent[i]]
    return i
  }
  const join = (i: number, j: number) => {
    parent[root(i)] = root(j)
  }
  const edges: [number, number][] = []
  const borders: [number, number][] = []
  const active = (c: Cell) => !c.off && c.k !== 'sun'
  cells.forEach((c, i) => {
    if (active(c)) lookup.set(at(c), i)
  })
  for (const [id, z] of s.sectors) {
    for (const i of z.indices) {
      const c = cells[i]
      if (!active(c)) continue
      const edge = (d: number, pull = false) => {
        const j = lookup.get(next(c, d))
        // An arm only pulls. Counting its rear neighbour's attempted send
        // as well would duplicate this crossing or invent an input at the side.
        if (j === undefined || (!pull && cells[j].k === 'arm')) return
        edges.push(pull ? [j, i] : [i, j])
        if (at(sector(cells[j])) === id) join(i, j)
        else borders.push([i, j])
      }
      if (hasOutput(c.k)) edge(c.d)
      if (c.k === 'fork' || c.k === 'bridge') edge((c.d + 1) % 4)
      if (c.k === 'arm') edge((c.d + 2) % 4, true)
    }
  }
  for (const [a, b] of borders) join(a, b)
  const groups = new Map<number, number[]>()
  for (const i of lookup.values()) {
    const k = root(i)
    if (!groups.has(k)) groups.set(k, [])
    groups.get(k)!.push(i)
  }
  // An empty, unpowered branch cannot wake without a topology edit.
  const work = [...groups.values()]
    .filter((g) =>
      g.some((i) => {
        const c = cells[i]
        return (
          c.k === 'mine' ||
          c.out ||
          c.aux ||
          c.wait ||
          c.prog ||
          (c.k !== 'hub' && Object.keys(c.in).length)
        )
      }),
    )
    .sort((a, b) => b.length - a.length)
  // Split heavy components by recursive spatial bisection. Small independent
  // networks stay intact so many disjoint lines incur no coordination cost.
  const total = work.reduce((n, g) => n + g.length, 0)
  const target = Math.max(256, Math.ceil(total / limit))
  const chunks: number[][] = []
  let split = 0
  function cut(g: number[], n: number) {
    if (n <= 1) {
      chunks.push(g)
      return
    }
    let x0 = Infinity,
      x1 = -Infinity,
      y0 = Infinity,
      y1 = -Infinity
    for (const i of g) {
      const t = cells[i]
      x0 = Math.min(x0, t.x)
      x1 = Math.max(x1, t.x)
      y0 = Math.min(y0, t.y)
      y1 = Math.max(y1, t.y)
    }
    const k = x1 - x0 >= y1 - y0 ? 'x' : 'y',
      other = k === 'x' ? 'y' : 'x'
    g.sort((a, b) => cells[a][k] - cells[b][k] || cells[a][other] - cells[b][other])
    const left = n >> 1,
      mid = Math.round((g.length * left) / n)
    cut(g.slice(0, mid), left)
    cut(g.slice(mid), n - left)
  }
  for (const g of work) {
    const n = Math.min(limit, Math.max(1, Math.round(g.length / target)))
    if (n > 1) split++
    cut(g, n)
  }
  const parts: Slice[] = Array.from({ length: Math.min(chunks.length, limit) }, () => ({
    indices: [],
    total: cells.length,
    seam: [],
    fixes: [],
  }))
  for (const g of chunks.sort((a, b) => b.length - a.length)) {
    const a = parts.reduce((a, b) => (a.indices.length <= b.indices.length ? a : b))
    for (const i of g) a.indices.push(i)
  }
  const lane = new Int32Array(cells.length).fill(-1),
    local = new Int32Array(cells.length)
  parts.forEach((p, j) => {
    p.indices.sort((a, b) => a - b)
    p.indices.forEach((i, k) => {
      lane[i] = j
      local[i] = k
    })
  })
  const boundary = new Set<number>()
  let cuts = 0
  const crossings: number[] = []
  const routes = new Map<Cell, Set<Cell>>()
  let moved = 0
  const observe: Transfer = (a, b) => {
    if (routes.get(a)?.has(b)) moved++
  }
  for (const [i, j] of edges) {
    if (lane[i] === lane[j]) continue
    if (!routes.has(cells[i])) routes.set(cells[i], new Set())
    routes.get(cells[i])!.add(cells[j])
    crossings.push(i)
    cuts++
    boundary.add(i)
    boundary.add(j)
    // A deferred merge consults every other supplier when choosing its winner.
    if (cells[j].k === 'merge')
      for (let d = 0; d < 4; d++) {
        const n = lookup.get(next(cells[j], d))
        if (n !== undefined && lane[n] >= 0) boundary.add(n)
      }
  }
  for (const i of boundary) parts[lane[i]].seam.push(local[i])
  return {
    parts,
    links: borders.length,
    networks: work.length,
    idle: groups.size - work.length,
    split,
    cuts,
    crossings,
    observe,
    get moved() {
      return moved
    },
  }
}
// A cross-lane read/write footprint must be replayed at the barrier. Once an
// action is postponed, later actions touching any of its cells must follow it.
// This includes merge lookahead reads and both possible exits of a fork.
class Fence implements Guard {
  flags: Uint8Array
  footprints: number[][] = []
  arms: number[][] = []
  touched: number[] = []
  pulls: number[] = []
  sends: number[] = []
  slice: Slice
  constructor(s: Factory) {
    this.slice = s.slice!
    this.flags = new Uint8Array(s.w.tiles.length)
    const ids = new Map(s.w.tiles.map((c, i) => [at(c), i]))
    for (let i = 0; i < s.w.tiles.length; i++) {
      const c = s.w.tiles[i]
      const a = [i]
      const visit = (d: number) => {
        const j = ids.get(next(c, d))
        if (j === undefined) return
        a.push(j)
        const dest = s.w.tiles[j]
        if (dest.k === 'merge')
          for (let q = 0; q < 4; q++) {
            const n = ids.get(next(dest, q))
            if (n !== undefined) a.push(n)
          }
      }
      visit(c.d)
      if (c.k === 'fork' || c.k === 'bridge') visit((c.d + 1) % 4)
      this.footprints.push(a)
      if (c.k === 'arm') {
        const n = ids.get(next(c, (c.d + 2) % 4))
        this.arms[i] = n === undefined ? [i] : [i, n]
      }
    }
  }
  begin() {
    this.touched = []
    this.pulls = []
    this.sends = []
    this.flags.fill(0)
    for (const i of this.slice.seam) this.flags[i] = 1
  }
  delay(i: number, pull: boolean) {
    const a = pull ? this.arms[i] : this.footprints[i]
    for (let j = 0; j < a.length; j++)
      if (this.flags[a[j]]) {
        for (const k of a)
          if (this.flags[k] !== 2) {
            this.flags[k] = 2
            this.touched.push(k)
          }
        ;(pull ? this.pulls : this.sends).push(this.slice.indices[i])
        return true
      }
    return false
  }
}
export type Init = {
  type: 'init'
  slice: Slice
  cells: Cell[]
  veins: World['rocks']
  tick: number
  fraction: number
}
export type Batch = {
  type: 'run'
  tick: number
  n: number
  power: number
  demand: number
  fixes?: Correction[]
}
export type Result = {
  tick: number
  fraction: number
  data: Uint32Array
  made: Bag
  consumed: Bag
  history: World['history']
  ms: number
  pulls: number[]
  sends: number[]
  touched: number[]
}
export function seed(s: Factory, slice: Slice): Init {
  const cells = slice.indices.map((i) => s.w.tiles[i])
  return {
    type: 'init',
    slice,
    cells,
    veins: cells.filter((c) => c.k === 'mine').map((c) => ({ x: c.x, y: c.y, ore: s.veins.get(at(c))! })),
    tick: s.w.tick,
    fraction: s.w.fraction,
  }
}
export function init(msg: Init) {
  const s = new Factory({ name: '分区', v: 2, tiles: [], rocks: [], orders: [{ what: 'ore', qty: 1 }] })
  Object.assign(s.w, { tiles: msg.cells, rocks: msg.veins, tick: msg.tick, fraction: msg.fraction })
  s.reindex()
  s.slice = msg.slice
  // Fixed property order keeps the hot worker arrays monomorphic.
  for (const c of s.w.tiles) c.traffic = []
  if (msg.slice.seam.length) s.guard = new Fence(s)
  return s
}
const codes = Object.fromEntries(items.map((k, i) => [k, i + 1])) as Record<Item, number>
export function pack(c: Cell) {
  return (
    c.prog |
    (c.auxProg << 6) |
    (c.wait << 10) |
    (c.side << 14) |
    (c.from << 18) |
    ((c.out ? codes[c.out] : 0) << 20) |
    ((c.aux ? codes[c.aux] : 0) << 24)
  )
}
export function unpack(c: Cell, x: number) {
  c.prog = x & 63
  c.auxProg = (x >>> 6) & 15
  c.wait = (x >>> 10) & 15
  c.side = (x >>> 14) & 15
  c.from = (x >>> 18) & 3
  const out = (x >>> 20) & 15,
    aux = (x >>> 24) & 15
  c.out = items[out - 1]
  c.aux = items[aux - 1]
}
const cache = new WeakMap<Slice, Uint32Array>()
export function simulate(s: Factory, b: Batch): Result {
  const t = performance.now(),
    w = s.w
  if (b.tick !== w.tick || (s.guard && b.n !== 1)) throw Error('Worker tick mismatch')
  for (const [i, x, bag] of b.fixes || []) {
    const c = w.tiles[i]
    unpack(c, x)
    if (bag) c.in = bag
  }
  w.made = {}
  w.consumed = {}
  w.history = {}
  s.power = b.power
  s.demand = b.demand
  s.run(b.n)
  // One scalar per local index. Send only new transfer timestamps, and
  // inventory entries on receivers. Never send full cells on the hot path.
  const cells = w.tiles
  let len = cells.length
  for (let i = 0; i < cells.length; i++) {
    const c = cells[i]
    if (c.stamp > b.tick) len += c.traffic.length
    if (c.k !== 'belt') for (const key in c.in) len += 2
  }
  const data = new Uint32Array(len)
  let p = cells.length
  for (let i = 0; i < cells.length; i++) {
    const c = cells[i]
    data[i] = pack(c)
    if (c.stamp > b.tick) {
      for (const tick of c.traffic) data[p++] = i | ((tick - b.tick) << 16)
      c.traffic.length = 0
    }
    if (c.k !== 'belt')
      for (const key in c.in) {
        data[p++] = 0x80000000 | i | (codes[key as Item] << 16)
        data[p++] = c.in[key as Item]!
      }
  }
  const g = s.guard as Fence | undefined
  return {
    data,
    tick: w.tick,
    fraction: w.fraction,
    made: w.made,
    consumed: w.consumed,
    history: w.history,
    ms: performance.now() - t,
    pulls: g?.pulls || [],
    sends: g?.sends || [],
    touched: g?.touched || [],
  }
}
export function commit(s: Factory, parts: Slice[], results: Result[], observe?: Transfer) {
  const w = s.w
  if (
    !results.length ||
    results.some((r) => r.tick !== results[0].tick || r.fraction !== results[0].fraction)
  )
    throw Error('Inconsistent batch')
  const pulls: number[] = [],
    sends: number[] = []
  for (let lane = 0; lane < results.length; lane++) {
    const { data, made, consumed } = results[lane],
      part = parts[lane],
      indices = part.indices
    for (const i of results[lane].pulls) pulls.push(i)
    for (const i of results[lane].sends) sends.push(i)
    let prev = cache.get(part)
    if (!prev) {
      prev = new Uint32Array(indices.length).fill(0xffffffff)
      cache.set(part, prev)
    }
    for (let i = 0; i < indices.length; i++) {
      if (prev[i] === data[i]) continue
      prev[i] = data[i]
      unpack(w.tiles[indices[i]], data[i])
    }
    for (let p = indices.length; p < data.length; ) {
      const h = data[p++],
        c = w.tiles[indices[h & 65535]]
      if (h >>> 31) c.in[items[((h >>> 16) & 15) - 1]] = data[p++]
      else {
        c.count++
        c.stamp = w.tick + (h >>> 16)
        c.traffic.push(c.stamp)
        while (c.traffic[0] <= c.stamp - 10 * HZ) c.traffic.shift()
      }
    }
    for (const k of items) {
      if (made[k]) w.made[k] = getN(w.made, k) + made[k]!
      if (consumed[k]) w.consumed[k] = getN(w.consumed, k) + consumed[k]!
    }
  }
  w.fraction = results[0].fraction
  while (w.tick < results[0].tick) {
    w.tick++
    for (const i of items) {
      let n = 0
      for (const r of results) for (const [t, amount] of r.history[i] || []) if (t === w.tick) n += amount
      if (n) {
        w.sent[i] = getN(w.sent, i) + n
        const log = (w.history[i] ??= [])
        log.push([w.tick, n])
        if (log.length > 60 * HZ) log.shift()
      }
    }
    if (pulls.length || sends.length) {
      const start = w.tick % w.tiles.length,
        n = w.tiles.length
      pulls.sort((a, b) => a - b)
      sends.sort((a, b) => ((a + n - start) % n) - ((b + n - start) % n))
      for (const i of pulls) s.pull(w.tiles[i], observe)
      for (const i of sends) s.dispatch(w.tiles[i], observe)
    }
    s.settle()
  }
  // Both ends of a cut may be edited by replay even when the receiver had
  // no runnable event of its own. Synchronize both sides on the next dispatch.
  parts.forEach((part, lane) => {
    if (!part.seam.length) return
    const prev = cache.get(part)!
    part.fixes = []
    if (!pulls.length && !sends.length) return
    const changed = new Set([...part.seam, ...results[lane].touched])
    for (const j of changed) {
      const c = w.tiles[part.indices[j]],
        x = pack(c)
      const stores = ['hub', 'store', 'fab', 'lab', 'kiln'].includes(c.k)
      if (x !== prev[j] || stores) part.fixes.push([j, x, stores ? { ...c.in } : undefined])
      prev[j] = x
    }
  })
  return pulls.length + sends.length
}
