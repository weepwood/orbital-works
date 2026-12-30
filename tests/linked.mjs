// Run against a real file:// build. Read the committed save and compare it to a
// fresh independent serial simulation at the *observed* tick, including traffic.
import { chromium, webkit, firefox } from 'playwright'
import { pathToFileURL } from 'node:url'
import assert from 'node:assert/strict'
import { continents } from '../src/continent.ts'
import { gunzipSync } from 'node:zlib'
import { isDeepStrictEqual } from 'node:util'
import fs from 'node:fs'
import { Factory } from '../src/sim.ts'
const engine = process.env.BROWSER || 'chromium'
const browser = await { chromium, webkit, firefox }[engine].launch()
const url = process.env.GAME_URL || pathToFileURL(process.cwd() + '/dist/index.html').href
const errors = []
const pick = (id) => '[data-do="' + id + '"]'
const p = await browser.newPage({ viewport: { width: 1440, height: 900 } })
p.setDefaultTimeout(10000)
let launched = 0
p.on('worker', () => launched++)
p.on('pageerror', (e) => errors.push(e.message))
const click = (id) => p.locator(pick(id)).first().click()
const modal = (id) =>
  p
    .locator('#modal ' + pick(id))
    .first()
    .click()
const text = (sel) => p.locator(sel).innerText()
const start = async () => {
  await p.goto(url)
  await p.locator('#load').waitFor({ state: 'detached' })
}
const saved = async () => {
  await p.evaluate(() => document.querySelector('#toast').classList.remove('on'))
  await click('save')
  await p.waitForFunction(() => document.querySelector('#toast.on')?.innerText.includes('已保存'))
  const { data, backend } = await p.evaluate(async () => {
    const key = localStorage.getItem('orbitalWorks.3.active')
    const value = localStorage.getItem('orbitalWorks.3.slot.' + key)
    if (value !== '@db') return { data: value, backend: 'localStorage' }
    const data = await new Promise((resolve, reject) => {
      const req = indexedDB.open('orbitalWorks.v2')
      req.onsuccess = () => {
        const q = req.result.transaction('saves').objectStore('saves').get(key)
        q.onsuccess = () => {
          resolve(JSON.stringify(JSON.parse(q.result).world))
          req.result.close()
        }
        q.onerror = reject
      }
      req.onerror = reject
    })
    return { data, backend: 'IndexedDB' }
  })
  return { w: JSON.parse(data), backend }
}
try {
  await start()
  for (const { id, b } of continents) {
    await click('book')
    await modal('load-' + id)
    const r = new Factory(b)
    r.restore(
      JSON.parse(gunzipSync(Buffer.from(fs.readFileSync('dist/.cache/' + id + '.json', 'utf8'), 'base64'))),
    )
    for (const cpu of [4, 2]) {
      await click('atlas')
      await modal('cpu-' + cpu)
      assert.match(await text('#laneStats'), /拆分 1 个网络.+[1-9]\d* 条跨线程连接/)
      assert.equal(await text('#engine'), cpu + ' 个 Worker')
      await modal('seam')
      await p.locator('#laneLegend').waitFor()
      assert.ok((await text('#laneLegend')).includes('W' + cpu))
      await click('fit')
      await p.keyboard.press('p')
      await p.locator('#laneLegend').waitFor({ state: 'hidden' })
      await click('s4')
      await p.waitForFunction(
        (tick) => Number(document.querySelector('#zoneRead').dataset.steps) > tick + 22,
        r.w.tick,
      )
      assert.ok(Number(await p.getAttribute('#zoneRead', 'data-moves')) > 0)
      await click('pause')
      const { w, backend } = await saved()
      assert.equal(backend, 'IndexedDB')
      const n = w.tick - r.w.tick
      assert.ok(n > 20)
      r.run(n)
      assert.ok(isDeepStrictEqual(w, JSON.parse(JSON.stringify(r.w))), id + ' state differs at ' + w.tick)
      console.log(engine, id, cpu, 'Workers', w.tick, 'save parity PASS')
    }
  }
  assert.ok(launched >= 4)
  assert.deepEqual(errors, [])
} finally {
  await browser.close()
}
