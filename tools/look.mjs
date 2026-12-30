import { chromium } from 'playwright'
import { pathToFileURL } from 'node:url'
const b = await chromium.launch()
const sizes = process.argv.slice(2).map((x) => x.split('x').map(Number))
for (const [width, height] of sizes) {
  const p = await b.newPage({ viewport: { width, height } })
  p.on('pageerror', (e) => console.log(e))
  p.on('console', (m) => console.log(m.text()))
  await p.goto(pathToFileURL(process.cwd() + '/dist/index.html').href)
  await p.waitForTimeout(750)
  await p.screenshot({ path: '../v' + width + '.png' })
  if (width === 1440) {
    await p.keyboard.press('b')
    await p.waitForTimeout(400)
    await p.screenshot({ path: '../library.png' })
  }
  await p.close()
}
await b.close()
