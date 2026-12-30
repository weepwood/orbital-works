import { chromium } from 'playwright'
import { pathToFileURL } from 'node:url'
import fs from 'node:fs'
const b = await chromium.launch()
const p = await b.newPage({ viewport: { width: 1440, height: 900 } })
await p.goto(pathToFileURL(process.cwd() + '/dist/index.html').href)
await p.locator('#load').waitFor({ state: 'detached' })
const click = (id) =>
  p
    .locator('[data-do="' + id + '"]')
    .first()
    .click()
const capture = async (name, clip) => {
  await p.mouse.move(1, 1)
  await p.waitForTimeout(400)
  await p.screenshot({ path: 'docs/photos/' + name + '.jpg', quality: 95, clip })
}
fs.mkdirSync('docs/photos', { recursive: true })
await capture('cover')
for (const id of ['estuary', 'helix', 'matrix']) {
  if (id !== 'estuary') {
    await click('book')
    await click('load-' + id)
  }
  await p.evaluate(() => (document.querySelector('#hud').style.visibility = 'hidden'))
  await capture(id, { x: 8, y: 58, width: 1424, height: 710 })
  await p.evaluate(() => (document.querySelector('#hud').style.visibility = 'visible'))
}
await capture('mother')
await p.setViewportSize({ width: 1440, height: 1300 })
await p.waitForTimeout(950)
await click('atlas')
await p.waitForTimeout(200)
await p.locator('#modal').screenshot({ path: 'docs/photos/atlas.jpg', quality: 94 })
await click('lanes')
await p.setViewportSize({ width: 1440, height: 900 })
await click('fit')
await p.waitForTimeout(850)
await capture('sectors')
await click('atlas')
await click('seam')
await capture('seam')
await p.keyboard.press('p')
await click('atlas')
await p.fill('#xcoord', '-3')
await p.fill('#ycoord', '21')
await click('navigate')
await capture('bridge')
await b.close()
