// Run against a real file:// build. Read the committed save and compare it to a
// fresh independent serial simulation at the *observed* tick, including traffic.
import { chromium, webkit, firefox } from 'playwright'
import { pathToFileURL } from 'node:url'
import assert from 'node:assert/strict'
import { mega } from '../src/mega.ts'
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
  await p.waitForFunction(() => document.querySelector('#zoneRead').innerText.includes('Worker'))
  await click('s4')
  for (const { id, b } of mega) {
    if (id) {
      await click('book')
      await modal('load-' + id)
      await click('s4')
    }
    await p.waitForTimeout(900)
    const status = await text('#zoneRead')
    await click('pause')
    const { w, backend } = await saved()
    const r = new Factory(b)
    r.run(w.tick)
    assert.ok(w.tick > (id === 'capital' ? 3200 : 2000) + 5)
    assert.deepEqual(w, JSON.parse(JSON.stringify(r.w)))
    assert.match(status, /Worker/)
    assert.equal(await text('#rate'), r.rate(b.orders[0].what) + ' 件/分')
    console.log(engine, id, status, 'save', backend, w.tick, 'serial parity verified')
    await click('atlas')
    await modal('cpu-2')
    assert.match(await text('#engine'), /2 个 Worker/)
    await modal('cpu-1')
    assert.equal(await text('#engine'), '主线程')
    await modal('cpu-4')
    assert.equal(await text('#engine'), '4 个 Worker')
    await modal('zones')
    await p.keyboard.press('m')
    await modal('zones')
    await click('s2')
    await p.waitForTimeout(450)
    await click('pause')
    const after = (await saved()).w
    r.run(after.tick - w.tick)
    assert.deepEqual(after, JSON.parse(JSON.stringify(r.w)))
  }
  assert.ok(launched >= 4)
  await click('atlas')
  await modal('scope')
  await p.fill('#xcoord', '255')
  await p.fill('#ycoord', '-252')
  await modal('navigate')
  await click('b-sun')
  await p.mouse.click(720, 423)
  const edited = (await saved()).w
  assert.ok(edited.tiles.some((t) => t.x === 255 && t.y === -252 && t.k === 'sun'))
  await click('undo')
  assert.equal((await saved()).w.tiles.length, 3492)
  await click('atlas')
  await modal('zone-next')
  await click('fit')
  await click('book')
  await modal('expand')
  await modal('add-weave')
  const extra = (await saved()).w
  assert.equal(extra.tiles.length, 3492 + 768)
  await p.reload()
  await p.locator('#load').waitFor({ state: 'detached' })
  await click('pause')
  const restored = (await saved()).w
  assert.equal(restored.tiles.length, extra.tiles.length)
  assert.ok(restored.tick >= extra.tick)
  const replay = new Factory(extra)
  replay.restore(extra)
  replay.run(restored.tick - extra.tick)
  assert.deepEqual(restored, JSON.parse(JSON.stringify(replay.w)))
  console.log(engine, 'border placement, undo, expansion, persistence and resume PASS')
  await click('book')
  await modal('load-free')
  await click('atlas')
  await p.fill('#xcoord', '236')
  await p.fill('#ycoord', '238')
  await modal('navigate')
  await click('b-mine')
  await p.mouse.click(720, 423)
  assert.ok((await saved()).w.tiles.some((t) => t.x === 236 && t.y === 238 && t.k === 'mine'))
  const bad = await browser.newPage()
  bad.on('pageerror', (e) => errors.push(e.message))
  await bad.addInitScript(() => {
    window.Worker = class {
      constructor() {
        throw Error('Unavailable')
      }
    }
  })
  await bad.goto(url)
  await bad.locator('#load').waitFor({ state: 'detached' })
  await bad.waitForFunction(() => document.querySelector('#zoneRead').innerText.includes('回退'))
  const n = await bad.locator('#total em').innerText()
  await bad.waitForFunction((n) => document.querySelector('#total em').innerText !== n, n)
  assert.deepEqual(errors, [])
  console.log(engine, 'remote deposit, worker fallback PASS')
} finally {
  await browser.close()
}
