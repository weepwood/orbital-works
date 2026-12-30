import { chromium } from 'playwright'
import { pathToFileURL } from 'node:url'
import { resolve } from 'node:path'
import { Factory } from '../src/sim.ts'
import { fixture } from './load.mjs'
import { mega } from '../src/mega.ts'
const browser = await chromium.launch()
const file = process.env.BENCH_HTML || 'dist/index.html'
const old = !!process.env.LEGACY
const runs = old ? [100, 500, 2000] : [100, 500, 2000, 3492, 3492]
console.log(file, browser.version(), '1440x900, 1x, 300 frames per run')
try {
  for (const [j, count] of runs.entries()) {
    const s = new Factory(count === 3492 ? mega.at(-1).b : fixture(count))
    s.run(count === 3492 ? 3200 : 600)
    const page = await browser.newPage({ viewport: { width: 1440, height: 900 } })
    await page.addInitScript(
      ({ layout, snapshot }) => {
        localStorage.setItem('orbitalWorks.2.customTemplate', layout)
        localStorage.setItem('orbitalWorks.2.slot.custom', snapshot)
        localStorage.setItem('orbitalWorks.2.active', 'custom')
      },
      { layout: JSON.stringify(s.design()), snapshot: JSON.stringify(s.w) },
    )
    await page.goto(pathToFileURL(resolve(file)).href)
    await page.locator('#load').waitFor({ state: 'detached' })
    if (j === 4) {
      await page.keyboard.press('m')
      await page.click('[data-do=cpu-1]')
      await page.keyboard.press('Escape')
    }
    await page.waitForTimeout(1400)
    const result = await page.evaluate(async () => {
      const delta = [],
        now = performance.now(),
        steps = Number(document.querySelector('#zoneRead')?.dataset.steps)
      let last
      for (let i = 0; i <= 300; i++) {
        const t = await new Promise((r) => requestAnimationFrame(r))
        if (last) delta.push(t - last)
        last = t
      }
      const hz =
        ((Number(document.querySelector('#zoneRead')?.dataset.steps) - steps) * 1000) /
        (performance.now() - now)
      const p = delta.sort((a, b) => a - b)
      return {
        label: document.querySelector('#scene').innerText,
        p95: p[284].toFixed(2),
        p99: p[296].toFixed(2),
        msStepP95: document.querySelector('#zoneRead')?.dataset.p95,
        ticksPerSec: hz.toFixed(1),
        mode: document.querySelector('#zoneRead')?.textContent,
      }
    })
    const cdp = await page.context().newCDPSession(page)
    await cdp.send('HeapProfiler.collectGarbage')
    const heap = await cdp.send('Runtime.getHeapUsage')
    console.log(
      count,
      JSON.stringify({
        ...result,
        mainHeapMiB: (heap.usedSize / 1048576).toFixed(2),
        saveBytes: Buffer.byteLength(JSON.stringify(s.w)),
      }),
    )
    await page.close()
  }
} finally {
  await browser.close()
}
