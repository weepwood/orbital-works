import assert from 'node:assert/strict'
import { scenes, pioneer, guides } from '../src/plans.ts'
import { Factory, fresh, at, getN, items, inventory, validate, HZ } from '../src/sim.ts'
import { canPlace, build, dismantle, costOf, construct, research, getTech, techs } from '../src/career.ts'

function check(f) {
  const w = f.w
  for (const i of items) {
    const held = w.tiles.reduce(
      (sum, c) => sum + (c.k === 'hub' ? 0 : getN(c.in, i)) + Number(c.out === i) + Number(c.aux === i),
      0,
    )
    assert.equal(
      getN(w.made, i),
      getN(w.sent, i) + getN(w.consumed, i) + getN(w.lost, i) + held,
      'material ' + i,
    )
    if (w.career) {
      assert.equal(
        (i === 'plate' ? 58 : 0) + getN(w.sent, i),
        getN(w.bank, i) + getN(w.invested, i) + getN(costOf(w.tiles), i),
        'finance ' + i,
      )
      assert.ok(getN(w.bank, i) >= 0)
    }
  }
  assert.equal(f.grid.size, w.tiles.length)
  for (const c of w.tiles.filter((t) => t.k === 'store')) assert.ok(inventory(c) <= 32)
}
const sim = new Factory(pioneer.b, true)
assert.ok(canPlace(sim, { x: 1, y: 0, k: 'lab', d: 0 }))
assert.ok(canPlace(sim, { x: 9, y: 0, k: 'belt', d: 0 }))
assert.ok(canPlace(sim, { x: 1, y: 0, k: 'mine', d: 0 }))
const denied = JSON.stringify(sim.w)
assert.ok(research(sim, getTech('press')))
assert.ok(construct(sim, guides[5]))
assert.equal(denied, JSON.stringify(sim.w))
const paid = build(sim, { x: 0, y: 0, k: 'belt', d: 0 })
assert.equal(sim.w.bank.plate, 57)
dismantle(sim, paid)
dismantle(sim, paid)
assert.equal(sim.w.bank.plate, 58)
for (const [step, tech, sec] of [
  [0, [], 100],
  [1, ['press', 'grid', 'base', 'chem'], 60],
  [2, ['pcb', 'move'], 60],
  [4, ['cell', 'chip'], 60],
  [5, ['servo'], 100],
  [3, [], 100],
]) {
  for (const id of tech) {
    assert.equal(research(sim, getTech(id)), '')
    assert.ok(research(sim, getTech(id)))
  }
  assert.equal(construct(sim, guides[step]), '')
  sim.run(sec * HZ)
  check(sim)
  assert.equal(sim.w.tiles.filter((t) => t.k !== 'sun' && !t.count).length, 0)
  console.log('site', step + 1, sim.w.level, sim.w.tech.length, 'techs,', sim.demand, '/', sim.power, 'MW')
}
assert.equal(sim.w.tech.length, techs.length)
assert.ok(sim.w.sent.servo > 0)
assert.ok(sim.w.streak > 0 && sim.w.level === 3)
const port = sim.w.tiles.find((t) => t.k === 'hub')
port.off = true
sim.run(HZ * 20)
assert.equal(sim.w.streak, 0)
port.off = false
sim.run(HZ * 80)
assert.equal(sim.w.level, 3)
const restored = new Factory(pioneer.b, true)
restored.restore(structuredClone(sim.w))
sim.run(HZ * 120)
restored.run(HZ * 120)
assert.deepEqual(sim.w, restored.w)
assert.equal(sim.w.level, 4)
check(sim)
// Directed bridge lanes, including isolated backpressure in all orientations.
const delta = [
  [1, 0],
  [0, 1],
  [-1, 0],
  [0, -1],
]
const cell = (x, y, k, d = 0, o = {}) => ({ x, y, k, d, ...o })
const model = (...tiles) => new Factory({ ...pioneer.b, tiles })
for (let d = 0; d < 4; d++) {
  const e = (d + 1) % 4
  const f = model(cell(0, 0, 'bridge', d), cell(...delta[d], 'hub'), cell(...delta[e], 'hub'))
  const [bridge, over, under] = f.w.tiles
  over.off = true
  assert.ok(f.receive(bridge, 'plate', (d + 2) % 4))
  assert.ok(f.receive(bridge, 'foil', (e + 2) % 4))
  assert.ok(!f.receive(bridge, 'gear', d))
  f.run(40)
  assert.equal(bridge.out, 'plate')
  assert.equal(under.in.foil, 1)
  assert.equal(under.in.plate, undefined)
  over.off = false
  f.run(2)
  assert.equal(over.in.plate, 1)
}
// Filtered arm pulls sideways and cannot empty the reserve.
const f = model(
  cell(-1, 0, 'store', 1, { reserve: 4 }),
  cell(0, 0, 'arm', 0, { filter: 'foil' }),
  cell(1, 0, 'hub'),
)
const [store, arm, hub] = f.w.tiles
for (let i = 0; i < 32; i++) assert.ok(f.receive(store, i < 8 ? 'plate' : 'foil', 1))
assert.equal(f.receive(store, 'chip', 1), false)
hub.off = true
f.run(100)
assert.equal(arm.out, 'foil')
assert.equal(inventory(store), 31)
hub.off = false
f.run(600)
assert.equal(hub.count, 24)
assert.equal(store.in.plate, 8)
delete arm.filter
f.run(300)
assert.equal(inventory(store), 4)
assert.equal(hub.count, 28)
const g = model(cell(0, 0, 'fork', 0, { filter: 'plate' }), cell(1, 0, 'hub'), cell(0, 1, 'hub'))
const [fork, a, b] = g.w.tiles
a.off = true
g.receive(fork, 'plate', 2)
g.run(40)
assert.equal(b.count, 0)
assert.equal(fork.out, 'plate')
a.off = false
g.run(1)
g.receive(fork, 'foil', 2)
g.run(40)
assert.equal(a.in.plate, 1)
assert.equal(b.in.foil, 1)
// Rear priority outranks both sides, then fair arbitration when disabled.
for (const priority of [1, 2, 3]) {
  const m = model(
    cell(0, 0, 'merge', 0, { priority }),
    cell(-1, 0, 'belt', 0),
    cell(0, -1, 'belt', 1),
    cell(0, 1, 'belt', 3),
  )
  const [joint, ...inputs] = m.w.tiles
  for (const c of inputs) {
    c.prog = 13
    c.out = 'gear'
  }
  m.step()
  assert.equal(joint.from, priority)
}
for (const s of scenes.slice(5, 9)) {
  const f = new Factory(s.b)
  let first = 0
  for (let j = 0; j < 12; j++) {
    f.run(60 * HZ)
    check(f)
    if (!j) assert.equal(f.w.tiles.filter((c) => !c.count && c.k !== 'sun').length, 0)
    if (s.id === 'sort' && j > 0)
      for (const i of ['plate', 'foil']) assert.ok(f.rate(i) >= 41 && f.rate(i) <= 45)
  }
  if (s.id === 'sort')
    for (const h of f.w.tiles.filter((x) => x.k === 'hub')) assert.equal(Object.keys(h.in).length, 1)
}
assert.equal(validate({ ...scenes[0].b, v: 1 }).v, 2)
for (const bad of [
  cell(0, 0, 'arm', 0, { filter: 'abc' }),
  cell(0, 0, 'store', 0, { reserve: 33 }),
  cell(0, 0, 'fab', 0, { product: 'wood' }),
]) {
  assert.throws(() => model(bad))
}
console.log(
  'PASS 9 researches, 6 layouts, 120s interruption and recovery, budgets, material balance, cap, lanes, arm, routing',
)
