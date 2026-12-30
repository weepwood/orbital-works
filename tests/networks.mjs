import { continents } from '../src/continent.ts'
import { Factory, items, getN, at, next, hasOutput } from '../src/sim.ts'
import { partition, init, seed, simulate, commit } from '../src/partition.ts'
import assert from 'node:assert/strict'
import { isDeepStrictEqual } from 'node:util'
import fs from 'node:fs'
import { gunzipSync } from 'node:zlib'
function check(a, b) {
  if (!isDeepStrictEqual(a.w, b.w)) {
    for (let i = 0; i < a.w.tiles.length; i++) {
      if (!isDeepStrictEqual(a.w.tiles[i], b.w.tiles[i])) {
        console.log('first differing cell', a.w.tick, i, a.w.tiles[i], b.w.tiles[i])
        throw new Error('State diverged')
      }
    }
    assert.deepEqual({ ...a.w, tiles: null }, { ...b.w, tiles: null })
  }
  assert.equal(a.power, b.power)
  const w = a.w
  for (const i of items) {
    const held = w.tiles.reduce(
      (n, c) => n + (c.k === 'hub' ? 0 : getN(c.in, i)) + Number(c.out === i) + Number(c.aux === i),
      0,
    )
    assert.equal(getN(w.made, i), getN(w.sent, i) + getN(w.consumed, i) + held)
  }
}
function run(a, b, cap, n, expectSingle = true) {
  const q = partition(b, cap)
  if (expectSingle) assert.equal(q.networks, 1)
  assert.equal(q.parts.length, cap)
  assert.ok(q.cuts > 0)
  const ws = q.parts.map((p) => init(structuredClone(seed(b, p))))
  let replayed = 0
  for (let j = 0; j < n; j++) {
    const replies = ws.map((w, i) =>
      simulate(w, {
        type: 'run',
        n: 1,
        tick: b.w.tick,
        demand: b.demand,
        power: b.power,
        fixes: structuredClone(q.parts[i].fixes),
      }),
    )
    replayed += commit(b, q.parts, replies)
    a.step()
    if (j === 1 || j === n - 1 || j === 30) check(a, b)
  }
  console.log('  cap', cap, 'cuts', q.cuts, 'barrier actions', replayed, 'of', n * b.grid.size, 'visits')
  assert.ok(replayed > 0)
}
for (const { id, b } of continents) {
  if (process.env.SCENE && id !== process.env.SCENE) continue
  const a = new Factory(b),
    mirror = new Factory(b)
  const path = 'dist/.cache/' + id + '.json'
  if (process.env.PREWARM && fs.existsSync(path))
    a.restore(JSON.parse(gunzipSync(Buffer.from(fs.readFileSync(path, 'utf8'), 'base64'))))
  else a.run(3600)
  mirror.restore(structuredClone(a.w))
  const snapshot = structuredClone(a.w.sent)
  assert.ok(a.w.tiles.every((c) => c.k === 'sun' || c.count > 0))
  console.log(id, a.grid.size, 'warm', snapshot)
  run(a, mirror, 4, 240)
  run(a, mirror, 2, 72)
  // Invalidate the graph, stall some exits and force shared power transitions.
  for (const s of [a, mirror]) {
    s.w.tiles.forEach((t, i) => {
      if (t.k === 'sun' || (t.k === 'hub' && i % 3 === 0)) t.off = true
    })
    s.w.orders = [
      { what: 'chip', qty: 1 },
      { what: 'servo', qty: 1 },
      { what: 'battery', qty: 1 },
    ]
    s.w.level = 0
    s.reindex()
  }
  run(a, mirror, 4, 80, false)
  assert.equal(a.w.level, 3)
  for (const s of [a, mirror]) {
    s.w.tiles.forEach((t) => (t.off = false))
    s.reindex()
  }
  run(a, mirror, 3, 55)
  console.log(id, 'PASS 4,2,4,3 exact-state parity, brownout, order and stall')
}
