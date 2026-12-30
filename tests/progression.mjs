// Deterministic browser clock. Drive actual UI commands and read only persisted player progress.
import { chromium, firefox, webkit } from 'playwright'
import { pathToFileURL } from 'node:url'
import assert from 'node:assert/strict'
import { scenes } from '../src/plans.ts'
import { Factory } from '../src/sim.ts'
const engine = process.env.BROWSER || 'chromium'
const b = await { chromium, firefox, webkit }[engine].launch()
const url = process.env.GAME_URL || pathToFileURL(process.cwd() + '/dist/index.html').href
const errors = []
try {
  const p = await b.newPage({ viewport: { width: 1440, height: 900 } })
  p.setDefaultTimeout(8000)
  p.on('pageerror', (e) => errors.push(e.message))
  await p.addInitScript(() => {
    let time,
      frames = []
    window.requestAnimationFrame = (fn) => frames.push(fn)
    window.steps = (n) => {
      time ??= performance.now()
      for (let j = 0; j < n; j++) {
        time += 250
        for (const cb of frames.splice(0)) cb(time)
      }
    }
  })
  const start = async () => {
    await p.goto(url)
    await p.waitForFunction(() => !document.querySelector('#load'), null, { polling: 50 })
    await step(1)
  }
  const step = (n) => p.evaluate((n) => window.steps(n), n)
  const click = async (id, modal = false) => {
    const ok = await p
      .locator((modal ? '#modal ' : '') + '[data-do="' + id + '"]')
      .first()
      .evaluate((el) => {
        if (el.disabled || el.closest('[hidden]') || !el.getClientRects().length) return false
        el.click()
        return true
      })
    assert.ok(ok, 'Expected operable ' + id)
  }
  const dialog = (id) => click(id, true)
  const save = async () => {
    await click('save')
    return p.evaluate(() =>
      JSON.parse(
        localStorage.getItem('orbitalWorks.3.slot.' + localStorage.getItem('orbitalWorks.3.active')),
      ),
    )
  }
  await start()
  assert.equal(await p.textContent('#scene'), '双翼星河港')
  await click('heat')
  assert.equal(await p.locator('#heatLegend').isVisible(), true)
  await click('heat')
  await click('tech')
  await dialog('load-career')
  await dialog('quote-0')
  await dialog('construct-0')
  assert.equal((await save()).bank.plate, 24)
  await click('s4')
  await step(105)
  for (const [i, ids, secs] of [
    [1, ['press', 'grid', 'base', 'chem'], 60],
    [2, ['pcb', 'move'], 65],
    [4, ['cell', 'chip'], 65],
    [5, ['servo'], 105],
    [3, [], 210],
  ]) {
    await click('tech')
    for (const id of ids) await dialog('learn-' + id)
    await dialog('sites')
    await dialog('quote-' + i)
    await dialog('construct-' + i)
    await step(secs)
  }
  const won = await save()
  assert.equal(won.tech.length, 9)
  assert.ok(won.sent.servo > 0)
  assert.equal(won.level, 4)
  assert.equal(won.streak, 2400)
  await start()
  assert.equal((await save()).level, 4)
  await click('book')
  await dialog('expand')
  assert.match(await p.textContent('article'), /不能追加/)
  await dialog('cancel')
  console.log(
    engine,
    'PASS all research, six guided builds, final objective, reload, expansion restriction',
  )
  // Old slot fixture is read through the migration path. Keep the source value intact.
  const v1 = new Factory(scenes[0].b)
  v1.run(600)
  v1.w.v = 1
  for (const c of v1.w.tiles) for (const key of ['wait', 'auxProg', 'traffic']) delete c[key]
  for (const key of ['career', 'bank', 'tech', 'streak', 'consumed', 'lost', 'invested']) delete v1.w[key]
  const legacy = JSON.stringify(v1.w)
  await p.evaluate((json) => {
    localStorage.clear()
    localStorage.setItem('orbitalWorks.1.active', 'orbital')
    localStorage.setItem('orbitalWorks.1.slot.orbital', json)
  }, legacy)
  // A new page avoids the old page's pagehide autosave selecting a different slot.
  const test = await b.newPage()
  await test.addInitScript((json) => {
    localStorage.setItem('orbitalWorks.1.active', 'orbital')
    localStorage.setItem('orbitalWorks.1.slot.orbital', json)
  }, legacy)
  test.on('pageerror', (e) => errors.push(e.message))
  await test.goto(url)
  await test.locator('#load').waitFor({ state: 'detached' })
  assert.equal(await test.textContent('#scene'), scenes[0].b.name)
  await test.locator('[data-do=save]').first().click()
  assert.equal(await test.evaluate(() => localStorage.getItem('orbitalWorks.1.slot.orbital')), legacy)
  assert.ok(
    await test.evaluate(
      () => JSON.parse(localStorage.getItem('orbitalWorks.3.slot.orbital')).sent.chip >= 15,
    ),
  )
  assert.deepEqual(errors, [])
  console.log(engine, 'PASS legacy save was read and left intact')
} finally {
  await b.close()
}
