import { continents } from '../src/continent.ts'
import { Factory, next, at, HZ } from '../src/sim.ts'
import { partition, seed, init, simulate, commit } from '../src/partition.ts'
import { gunzipSync } from 'node:zlib'
import fs from 'node:fs'
import assert from 'node:assert/strict'
// Instrument successful physical transfers, separate from conservative
// read/write dependencies in the scheduler (e.g. an arm pulls from a store).
class Audit extends Factory {
  links = new Set()
  moves = 0
  log(a, b) {
    if (this.lanes.get(a) === this.lanes.get(b)) return
    this.links.add(at(a) + '>' + at(b))
    this.moves++
  }
  receive(t, i, d) {
    if (!super.receive(t, i, d)) return false
    this.log(this.grid.get(next(t, d)), t)
    return true
  }
  pull(t) {
    super.pull(t)
    if (t.out) this.log(this.grid.get(next(t, (t.d + 2) % 4)), t)
  }
}
for (const { id, b } of continents) {
  const s = new Audit(b)
  s.restore(
    JSON.parse(gunzipSync(Buffer.from(fs.readFileSync('dist/.cache/' + id + '.json', 'utf8'), 'base64'))),
  )
  const q = partition(s, 4)
  s.lanes = new Map()
  q.parts.forEach((p, n) => p.indices.forEach((i) => s.lanes.set(s.w.tiles[i], n)))
  assert.equal(q.networks, 1)
  assert.equal(q.parts.length, 4)
  const parallel = new Factory(b)
  parallel.restore(structuredClone(s.w))
  const lanes = partition(parallel, 4)
  const workers = lanes.parts.map((part) => init(structuredClone(seed(parallel, part))))
  const sent = { ...s.w.sent }
  s.run(60 * HZ)
  const rate = Object.fromEntries(Object.entries(s.w.sent).map(([i, n]) => [i, n - sent[i]]))
  console.log(
    id,
    '180-240s',
    rate,
    'logical cuts',
    q.cuts,
    'active paths',
    s.links.size,
    'movements',
    s.moves,
  )
  assert.ok(s.moves > 0)
  assert.equal(s.links.size, q.cuts)
  for (let t = 0; t < 60 * HZ; t++) {
    const replies = workers.map((w, i) =>
      simulate(w, {
        type: 'run',
        tick: parallel.w.tick,
        n: 1,
        power: parallel.power,
        demand: parallel.demand,
        fixes: lanes.parts[i].fixes,
      }),
    )
    commit(parallel, lanes.parts, replies, lanes.observe)
  }
  assert.equal(lanes.moved, s.moves)
  assert.deepEqual(parallel.w, s.w)
  console.log(id, 'all crossings verified, step 4800 save parity PASS')
}
