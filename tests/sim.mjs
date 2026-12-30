import { Factory, HZ, getN, validate, recipes, items } from '../src/sim.ts'
import { scenes } from '../src/plans.ts'
import assert from 'node:assert/strict'
function massBalance(factory) {
  const { w } = factory
  for (const i of items) {
    const consumed = items.reduce((sum, o) => sum + getN(w.made, o) * getN(recipes[o].req, i), 0)
    const inFlight = w.tiles.reduce(
      (sum, c) => sum + (c.k === 'hub' ? 0 : getN(c.in, i)) + (c.out === i ? 1 : 0) + (c.aux === i ? 1 : 0),
      0,
    )
    assert.equal(getN(w.made, i), consumed + inFlight + getN(w.sent, i), 'balance of ' + i)
  }
}
const expectedRates = {
  orbital: 50,
  ingot: 60,
  drive: 30,
  pcb: 60,
  twin: 60,
  aurora: 80,
  forge: 30,
  sort: 42,
  lattice: 100,
}
for (const { id, b } of scenes.slice(0, 9)) {
  const sim = new Factory(b),
    target = b.orders[0].what
  const copy = new Factory(JSON.parse(JSON.stringify(sim.design())))
  sim.run(30 * HZ)
  console.log(id, sim.grid.size, sim.power, sim.demand, sim.w.sent)
  assert.ok(getN(sim.w.sent, target) >= ({ forge: 2, sort: 3 }[id] ?? 4))
  const restored = new Factory(b)
  restored.restore(JSON.parse(JSON.stringify(sim.w)))
  sim.run(90 * HZ)
  copy.run(120 * HZ)
  restored.run(90 * HZ)
  assert.deepEqual(sim.w, copy.w)
  assert.deepEqual(sim.w, restored.w)
  console.log('t=120', sim.w.sent, 'rate', sim.rate(target))
  assert.equal(sim.rate(target), expectedRates[id])
  massBalance(sim)
  assert.equal(sim.grid.size, b.tiles.length)
  sim.run(1450 * HZ)
  assert.equal(sim.w.level, 3)
  massBalance(sim)
}
const demo = scenes[0].b
const jam = new Factory(demo)
for (const c of jam.w.tiles) if (c.k === 'hub') c.off = true
jam.run(180 * HZ)
assert.equal(getN(jam.w.sent, 'chip'), 0)
const before = JSON.stringify(jam.w.made)
jam.run(30 * HZ)
assert.equal(before, JSON.stringify(jam.w.made))
jam.w.tiles.find((c) => c.k === 'hub').off = false
jam.run(60 * HZ)
assert.ok(jam.w.sent.chip >= 45)
const power = new Factory(demo)
power.w.tiles.find((c) => c.k === 'sun').off = true
power.electricity()
assert.ok(power.demand > power.power)
power.run(2 * 60 * HZ)
assert.ok(power.rate('chip') < 35)
assert.throws(() => validate({ ...demo, tiles: [...demo.tiles, demo.tiles[0]] }))
assert.throws(() => validate({ ...demo, rocks: [] }))
assert.throws(() => validate({ ...demo, orders: [{ what: 'unknown', qty: 3 }] }))
assert.throws(() => validate({ ...demo, v: 3 }))
console.log('PASS')

const { expansion } = await import('../src/expand.ts')
const free = new Factory(scenes.at(-1).b)
for (const sc of scenes.slice(0, 9).sort((a, b) => b.b.tiles.length - a.b.tiles.length)) {
  const group = expansion(free, sc.b, { x: 0, y: 0 })
  assert.ok(group)
  const old = free.grid.size
  free.w.tiles.push(...group.tiles)
  free.w.rocks.push(...group.rocks)
  free.reindex()
  assert.equal(free.grid.size, old + sc.b.tiles.length)
  validate(free.design())
}
free.run(360 * HZ)
assert.equal(free.w.level, 4)
console.log('Combined lines in sandbox after 360 s', free.w.sent)
for (const s of [free, jam, power]) massBalance(s)
console.log('PASS expansion and material balance including jams and low power')
