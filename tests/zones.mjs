import assert from 'node:assert/strict'
import { Factory, items, getN, at, key, inside, LIMIT, MAX_CELLS, validate } from '../src/sim.ts'
import { partition, init, seed, simulate, commit } from '../src/partition.ts'
import { mega } from '../src/mega.ts'
import { scenes } from '../src/plans.ts'
const keys = new Set()
for (let x = -LIMIT; x <= LIMIT; x++) for (let y = -LIMIT; y <= LIMIT; y++) keys.add(key(x, y))
assert.equal(keys.size, 513 ** 2)
assert.ok(!inside(257, -256))
assert.throws(() => validate({ ...mega[0].b, tiles: Array(MAX_CELLS + 1) }))
function compare(a, b) {
  assert.deepEqual(a.w, b.w)
  assert.equal(a.power, b.power)
  for (const k of items) {
    const stock = a.w.tiles.reduce(
      (v, c) => v + (c.k === 'hub' ? 0 : getN(c.in, k)) + Number(c.out === k) + Number(c.aux === k),
      0,
    )
    assert.equal(getN(a.w.made, k), stock + getN(a.w.consumed, k) + getN(a.w.sent, k))
  }
}
function batch(a, b, n, m) {
  const plan = partition(b, m)
  const workers = plan.parts.map((p) => init(structuredClone(seed(b, p))))
  assert.ok(workers.length)
  let i = 0
  while (i < n) {
    const z = Math.min(
      n - i,
      plan.cuts || (b.power < b.demand && b.w.level < b.w.orders.length) ? 1 : 1 + (i % 8),
    )
    const cmd = { type: 'run', n: z, tick: b.w.tick, demand: b.demand, power: b.power }
    const replies = workers.map((s, i) =>
      simulate(s, { ...cmd, fixes: structuredClone(plan.parts[i].fixes) }),
    )
    commit(b, plan.parts, replies)
    a.run(z)
    if (i < 16 || i % 137 === 0) compare(a, b)
    i += z
  }
  compare(a, b)
}
for (const { id, b } of mega) {
  const reference = new Factory(b),
    parallel = new Factory(b)
  const plan = partition(parallel)
  assert.equal(plan.parts.length, 4)
  assert.ok(plan.links >= 20)
  batch(reference, parallel, 3600, 4)
  const w = reference.w
  assert.ok(w.tiles.every((t) => t.k === 'sun' || t.count))
  console.log(
    id,
    w.tiles.length,
    reference.sectors.size,
    plan.links,
    plan.networks,
    plan.parts.map((p) => p.indices.length),
    '180s',
    w.sent,
    'rate',
    Object.keys(w.sent).map((i) => reference.rate(i)),
  )
  const longRun = new Factory(b)
  longRun.restore(structuredClone(reference.w))
  const base = structuredClone(w.sent)
  longRun.run(20 * 600)
  const average = {}
  for (const i of Object.keys(base)) average[i] = (longRun.w.sent[i] - base[i]) / 10
  console.log(id, '10-minute average', average)
  if (longRun.w.level < 3) longRun.run(20 * 360)
  assert.equal(longRun.w.level, 3)
  for (const t of longRun.w.tiles.filter((t) => t.k === 'hub')) assert.equal(Object.keys(t.in).length, 1)
  for (const s of [reference, parallel]) {
    for (const t of s.w.tiles) if (t.k === 'hub' || t.k === 'sun') t.off = true
    s.w.orders = [{ what: s.w.orders[0].what, qty: 1 }]
    s.w.level = 0
    s.reindex()
  }
  batch(reference, parallel, 130, 2)
  const resume = new Factory(b)
  resume.restore(JSON.parse(JSON.stringify(parallel.w)))
  for (const s of [reference, resume]) {
    for (const t of s.w.tiles) t.off = false
    s.reindex()
  }
  batch(reference, resume, 150, 3)
  assert.equal(reference.w.level, 1)
}
for (const { b } of scenes.slice(5, 9)) {
  const a = new Factory(b),
    r = new Factory(b)
  for (const s of [a, r]) {
    for (const c of [...s.w.tiles, ...s.w.rocks]) {
      c.x += 225
      c.y -= 239
    }
    s.w.tiles.reverse()
    s.reindex()
  }
  batch(a, r, 2000, 4)
}
console.log(
  'PASS sparse map, cross-sector logistics, ordered parallel state, load, jam, brownout, conservation',
)
// A saturated map tests packed state, clipping-independent indexing and recovery.
import { stress } from './fixture.mjs'
const heavy = new Factory(stress)
heavy.run(220)
const heavyCopy = new Factory(stress)
heavyCopy.restore(structuredClone(heavy.w))
const slices = partition(heavy, 4).parts
const workers = slices.map((part) => init(structuredClone(seed(heavy, part))))
for (let j = 0; j < 6; j++) {
  const partial = workers.map((x) =>
    simulate(x, {
      type: 'run',
      tick: heavyCopy.w.tick,
      n: 4,
      demand: heavyCopy.demand,
      power: heavyCopy.power,
    }),
  )
  commit(heavyCopy, slices, partial)
  heavy.run(4)
}
compare(heavyCopy, heavy)
assert.ok(heavy.w.sent.plate > 0)
assert.equal(heavy.grid.size, 32768)
console.log(
  'PASS 32768 cells, 244 ticks, 4 lanes, delivered',
  heavy.w.sent,
  'JSON bytes',
  Buffer.byteLength(JSON.stringify(heavy.w)),
)
