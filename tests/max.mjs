import { chromium } from 'playwright'
import { pathToFileURL } from 'node:url'
import { stress } from './fixture.mjs'
import { Factory } from '../src/sim.ts'
import assert from 'node:assert/strict'
const b = await chromium.launch()
try {
  const p = await b.newPage({ viewport: { width: 1440, height: 900 } })
  const errors = []
  p.on('pageerror', (e) => errors.push(e.message))
  await p.goto(pathToFileURL(process.cwd() + '/dist/index.html').href)
  await p.locator('#load').waitFor({ state: 'detached' })
  await p.locator('#file').setInputFiles({
    name: 'stress.json',
    mimeType: 'application/json',
    buffer: Buffer.from(JSON.stringify(stress)),
  })
  await p.locator('[data-do=accept]').click()
  await p.waitForFunction(() => Number(document.querySelector('#zoneRead').dataset.steps) >= 260, null, {
    timeout: 90000,
  })
  const result = await p.evaluate(async () => {
    const d = document.querySelector('#zoneRead')
    const deltas = [],
      start = performance.now(),
      first = Number(d.dataset.steps)
    let previous
    for (let i = 0; i <= 300; i++) {
      const t = await new Promise((r) => requestAnimationFrame(r))
      if (previous) deltas.push(t - previous)
      previous = t
    }
    return {
      ticksPerSec: ((1000 * (Number(d.dataset.steps) - first)) / (performance.now() - start)).toFixed(1),
      p95: deltas.sort((a, b) => a - b)[284].toFixed(1),
      msStepP95: d.dataset.p95,
      mode: d.textContent,
    }
  })
  console.log(b.version(), result)
  await p.click('[data-do=pause]')
  await p.click('header [data-do=save]')
  await p.waitForFunction(() => document.querySelector('#toast').textContent.includes('已保存'))
  const get = () =>
    p.evaluate(
      () =>
        new Promise((resolve, reject) => {
          const o = indexedDB.open('orbitalWorks.v2')
          o.onsuccess = () => {
            const r = o.result.transaction('saves').objectStore('saves').get('custom')
            r.onerror = reject
            r.onsuccess = () => {
              resolve(JSON.stringify(JSON.parse(r.result).world))
              o.result.close()
            }
          }
        }),
    )
  const raw = await get()
  const w = JSON.parse(raw)
  const replay = new Factory(stress)
  replay.run(w.tick)
  assert.deepEqual(JSON.parse(JSON.stringify(replay.w)), w)
  console.log('parity after', w.tick, 'ticks,', w.sent, Buffer.byteLength(raw), 'bytes')
  await p.reload()
  await p.waitForFunction((t) => Number(document.querySelector('#zoneRead')?.dataset.steps) > t, w.tick)
  assert.equal(await p.locator('#scene').innerText(), stress.name)
  assert.deepEqual(errors, [])
  console.log('PASS full-scale import, worker run, save and reload')
} finally {
  await b.close()
}
