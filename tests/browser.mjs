// Run after npm run build. Optional: BROWSER=webkit / firefox.
import { chromium, webkit, firefox } from 'playwright'
import fs from 'node:fs'
import { pathToFileURL } from 'node:url'
import assert from 'node:assert/strict'
const engine = process.env.BROWSER || 'chromium'
const browser = await { chromium, webkit, firefox }[engine].launch()
const url = process.env.GAME_URL || pathToFileURL(process.cwd() + '/dist/index.html').href
const errors = []
const prefix = 'orbitalWorks.3.'
const pick = (id) => '[data-do="' + id + '"]'
async function open(width, height, touch = false) {
  const page = await browser.newPage({
    viewport: { width, height },
    hasTouch: touch,
    acceptDownloads: true,
  })
  page.setDefaultTimeout(6500)
  page.on('pageerror', (e) => errors.push(String(e)))
  page.on('requestfailed', (r) => errors.push(r.url().slice(0, 120)))
  page.on('request', (r) => {
    if (/^https?:/.test(r.url()) && !r.url().startsWith(url)) errors.push(r.url())
  })
  await page.goto(url)
  await page.locator('#load').waitFor({ state: 'detached' })
  return page
}
const tick = (ms) => new Promise((resolve) => setTimeout(resolve, ms))
try {
  const page = await open(1440, 900),
    press = (key) => page.keyboard.press(key)
  const click = (id) => page.locator(pick(id)).first().click()
  const dialog = (id) => page.locator('#modal ' + pick(id)).click()
  const get = (sel) => page.textContent(sel)
  const saved = async () => {
    await click('save')
    return page.evaluate(
      (p) => JSON.parse(localStorage.getItem(p + 'slot.' + localStorage.getItem(p + 'active'))),
      prefix,
    )
  }
  await click('book')
  await dialog('load-aurora')
  await click('pause')
  const scale = Math.min((1440 - 62) / (22 + 2.85), (900 - 80 - 146) / (17 / Math.sqrt(3) + 2.48)) * 0.965
  const cityClick = async (a, b) =>
    page.mouse.click(720 + a * scale, 417 + (0.39 + (b - 0.5) / Math.sqrt(3)) * scale)
  for (const [a, b, property, setting] of [
    [-2, -2, 'reserve', '12'],
    [9, 1, 'filter', 'battery'],
    [6, 0, 'priority', '2'],
    [7, -1, 'filter', 'coil'],
  ]) {
    await cityClick(a, b)
    await page.locator('select[data-prop=' + property + ']').selectOption(setting)
    const changed = (await saved()).tiles.find((t) => t.x - t.y === a && t.x + t.y === b)
    assert.equal(String(changed[property]), setting)
    await click('close')
    await press('z')
  }
  console.log(engine, 'warehouse levels, arm and fork filters, merge priority OK')
  await click('book')
  await dialog('load-orbital')
  await click('s4')
  await page.waitForFunction(() => Number(document.querySelector('#total em')?.textContent) > 16)
  await press('Space')
  const first = await saved()
  assert.ok(first.sent.chip > 15)
  await tick(350)
  assert.equal((await saved()).tick, first.tick)
  await click('tour')
  await page.locator('#tour').waitFor()
  await press('ArrowRight')
  await page.waitForFunction(() => document.querySelector('#sceneNum')?.textContent.includes('02'))
  await press('Space')
  await press('Escape')
  assert.equal((await saved()).tick, first.tick)
  await click('stats')
  assert.match(await get('article'), /交付/)
  await press('Escape')
  await click('power')
  assert.match(await get('article'), /46 MW/)
  await dialog('cancel')
  await click('help')
  await dialog('cancel')
  await page.mouse.click(686, 415)
  await page.locator('#panel').waitFor()
  assert.match(await get('#panel'), /装配机/)
  await click('gear')
  assert.equal((await saved()).tiles.find((c) => c.k === 'fab').gear, true)
  await click('toggle')
  assert.equal((await saved()).tiles.find((c) => c.k === 'fab').off, true)
  await click('remove')
  assert.equal((await saved()).tiles.length, first.tiles.length - 1)
  for (let j = 0; j < 3; j++) await press('z')
  assert.deepEqual((await saved()).tiles, first.tiles)
  console.log(engine, 'speed, production, paused tour, dialogs, select, recipe, toggle, delete and undo OK')
  await click('book')
  const dl = page.waitForEvent('download')
  await dialog('export')
  const file = await dl
  const raw = fs.readFileSync(await file.path(), 'utf8')
  assert.equal(JSON.parse(raw).tiles.length, first.tiles.length)
  const upload = (buffer) =>
    page
      .locator('#file')
      .setInputFiles({ name: 'layout.json', mimeType: 'application/json', buffer: Buffer.from(buffer) })
  await upload('{}')
  await page.waitForFunction(() => document.querySelector('#heading').textContent === '导入失败')
  await dialog('book')
  await upload(raw)
  await dialog('accept')
  await click('s4')
  await page.waitForFunction(() => Number(document.querySelector('#total em')?.textContent) > 0)
  await click('save')
  await page.reload()
  await page.waitForFunction(() => Number(document.querySelector('#total em')?.textContent) > 0)
  assert.equal(await get('#scene'), first.name)
  console.log(engine, 'download, invalid schema, upload, delivery, reload OK')
  for (const id of ['ingot', 'drive', 'pcb', 'twin', 'free']) {
    await click('book')
    await dialog('load-' + id)
    assert.ok((await saved()).name)
  }
  await press('Space')
  await click('book')
  await dialog('expand')
  await dialog('add-drive')
  assert.equal((await saved()).tiles.length, 14)
  await press('z')
  assert.equal((await saved()).tiles.length, 0)
  await click('fit')
  // Locate the first iron deposit from the projection of the unmodified sandbox.
  const u = Math.min(122, (1440 - 62) / (7 + 2.85), (900 - 80 - 146) / (9 / Math.sqrt(3) + 2.48))
  const cx = 720 + 3.5 * u,
    cy = 80 + (900 - 80 - 146) / 2 + (1.5 * u) / Math.sqrt(3) + 0.39 * u
  const xy = (n) => [cx + (-7 + n) * u, cy + ((n - 1) * u) / Math.sqrt(3)]
  const put = async (k, n) => {
    await click('b-' + k)
    await page.mouse.click(...xy(n))
  }
  await put('mine', 0)
  await put('kiln', 4)
  await put('hub', 5)
  await click('b-belt')
  await page.mouse.move(...xy(1))
  await page.mouse.down()
  await page.mouse.move(...xy(4), { steps: 16 })
  await page.mouse.up()
  await press('Escape')
  const built = await saved()
  assert.equal(built.tiles.length, 6, JSON.stringify(built.tiles))
  await click('s4')
  await page.waitForFunction(() => Number(document.querySelector('#total em')?.textContent) > 0)
  await click('book')
  await dialog('reset')
  await dialog('confirm')
  assert.equal((await saved()).tiles.length, 0)
  console.log(engine, 'switching, expand, undo, manually built 6 cells, delivered iron plate, reset OK')
  await page.close()
  for (const [width, height] of [
    [320, 640],
    [390, 844],
    [768, 1024],
    [1024, 768],
    [1171, 730],
    [1280, 720],
    [1440, 900],
    [844, 390],
  ]) {
    const p = await open(width, height, true)
    const bounds = await p.evaluate(() =>
      [...document.querySelectorAll('header,[data-do=book],header nav,#clock,#mission,#tools')]
        .filter((n) => n.getClientRects().length)
        .map((n) => [
          n.tagName,
          n.getBoundingClientRect().right,
          n.getBoundingClientRect().bottom,
          n.scrollWidth,
          n.clientWidth,
        ]),
    )
    for (const [name, right, bottom, scroll, client] of bounds)
      assert.ok(
        right <= width + 1 && bottom <= height + 1 && scroll <= client + 2,
        JSON.stringify({ width, name, right, bottom, scroll, client }),
      )
    if (width === 390) {
      await p.tap(pick('book'))
      await p.tap(pick('load-free'))
      await p.tap(pick('b-fab'))
      await p.touchscreen.tap(195, 405)
      await p.tap(pick('pick'))
      await p.touchscreen.tap(195, 405)
      await p.locator('#panel').waitFor()
      assert.match(await p.textContent('#panel'), /装配机/)
    }
    await p.close()
  }
  assert.deepEqual(errors, [])
  console.log(engine, '8 viewport checks, touch build and inspect OK, no runtime errors or failed requests')
} finally {
  await browser.close()
}
