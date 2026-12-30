import { performance } from 'node:perf_hooks'
const { Factory } = await import(process.env.SIM || '../src/sim.ts')
export function fixture(count) {
  const b = { v: 2, name: '连续分段压力线', tiles: [], rocks: [], orders: [{ what: 'plate', qty: 99999 }] }
  for (let i = 0; i < count; i++) {
    const x = (i % 45) - 22,
      y = Math.floor(i / 45) - 22,
      j = i % 15
    const k =
      j === 0 ? 'mine' : j === 3 ? 'kiln' : j === 13 || i === count - 1 ? 'hub' : j === 14 ? 'sun' : 'belt'
    b.tiles.push({ x, y, k, d: 0 })
    if (!j) b.rocks.push({ x, y, ore: 'ore' })
  }
  return b
}
if (process.argv[1]?.endsWith('load.mjs'))
  for (const n of [100, 500, 2000]) {
    const s = new Factory(fixture(n))
    s.run(600)
    const samples = []
    for (let i = 0; i < 1500; i++) {
      const t = performance.now()
      s.step()
      samples.push(performance.now() - t)
    }
    const bytes = Buffer.byteLength(JSON.stringify(s.w))
    console.log(n, 'P95', samples.sort((a, b) => a - b)[1424].toFixed(4), 'ms', s.w.sent, bytes, 'bytes')
  }
