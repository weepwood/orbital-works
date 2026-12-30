// npm run build first. For an optional legacy comparison set BENCH_HTML to
// an older local build. Both branches load the exact same checkpoint via IDB.
import { chromium } from 'playwright'
import { pathToFileURL } from 'node:url'
import { resolve } from 'node:path'
import { gunzipSync } from 'node:zlib'
import fs from 'node:fs'
import { continents } from '../src/continent.ts'
const b = await chromium.launch()
const url = pathToFileURL(resolve(process.env.BENCH_HTML || 'dist/index.html')).href
console.log('Browser', b.version(), process.env.BENCH_HTML || 'current build')
const p95 = (a) =>
  a
    .slice()
    .sort((x, y) => x - y)
    [Math.ceil(a.length * 0.95) - 1].toFixed(2)
try {
  for (const { id, b: layout } of continents) {
    if (process.env.SCENE && id !== process.env.SCENE) continue
    const p = await b.newPage({ viewport: { width: 1440, height: 900 } })
    // Exercise auto mode with 1, 2 or 4 Workers on the same machine.
    if (process.env.REPORTED_CORES)
      await p.addInitScript(
        (n) => Object.defineProperty(navigator, 'hardwareConcurrency', { get: () => n }),
        Number(process.env.REPORTED_CORES),
      )
    const errors = []
    p.on('pageerror', (e) => errors.push(e.message))
    await p.goto(url)
    await p.locator('#load').waitFor({ state: 'detached' })
    const json = gunzipSync(
      Buffer.from(fs.readFileSync('dist/.cache/' + id + '.json', 'utf8'), 'base64'),
    ).toString()
    await p.evaluate(
      ({ json, layout }) =>
        new Promise((resolve, reject) => {
          const db = indexedDB.open('orbitalWorks.v2')
          db.onsuccess = () => {
            const tx = db.result.transaction('saves', 'readwrite')
            tx.objectStore('saves').put(
              JSON.stringify({ world: JSON.parse(json), template: layout }),
              'custom',
            )
            tx.oncomplete = () => {
              localStorage.setItem('orbitalWorks.3.slot.custom', '@db')
              localStorage.setItem('orbitalWorks.3.customTemplate', '@db')
              resolve()
            }
            tx.onerror = reject
          }
        }),
      { json, layout },
    )
    await p.addInitScript(() => localStorage.setItem('orbitalWorks.3.active', 'custom'))
    await p.reload()
    await p.waitForFunction((name) => document.querySelector('#scene')?.textContent === name, layout.name)
    if (process.env.CPU) {
      await p.keyboard.press('m')
      await p.click('[data-do=cpu-' + process.env.CPU + ']')
      await p.keyboard.press('Escape')
    }
    if (process.env.FAST) await p.click('[data-do=s4]')
    await p.waitForTimeout(1350)
    const data = await p.evaluate(async () => {
      const r = document.querySelector('#zoneRead'),
        first = Number(r.dataset.steps)
      const dt = [],
        worker = [],
        main = [],
        start = performance.now()
      let last = 0
      for (let i = 0; i <= 240; i++) {
        const t = await new Promise((resolve) => requestAnimationFrame(resolve))
        if (last) dt.push(t - last)
        last = t
        worker.push(Number(r.dataset.compute))
        main.push(Number(r.dataset.deferred))
      }
      const perf = {
        delta: dt,
        worker,
        main,
        ticks:
          Math.round((10 * (Number(r.dataset.steps) - first) * 1000) / (performance.now() - start)) / 10,
        p95: r.dataset.p95,
        mode: r.innerText,
        cuts: r.dataset.links,
      }
      const canvas = document.querySelector('#factory')
      const wheel = []
      last = 0
      for (let i = 0; i < 31; i++) {
        canvas.dispatchEvent(
          new WheelEvent('wheel', {
            bubbles: true,
            clientX: 720,
            clientY: 450,
            deltaY: i % 2 ? 20 : -20,
            cancelable: true,
          }),
        )
        const t = await new Promise((resolve) => requestAnimationFrame(resolve))
        if (last) wheel.push(t - last)
        last = t
      }
      return { ...perf, wheel }
    })
    console.log(
      id,
      JSON.stringify({
        mode: data.mode,
        cuts: data.cuts,
        p95Step: data.p95,
        p95Frame: p95(data.delta),
        p95Zoom: p95(data.wheel),
        sampledWorker: p95(data.worker),
        barrier: p95(data.main),
        hz: data.ticks,
        errors,
      }),
    )
    await p.close()
    if (errors.length) throw new Error(errors.join(' '))
  }
} finally {
  await b.close()
}
