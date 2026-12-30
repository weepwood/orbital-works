import { chromium } from 'playwright'
import { pathToFileURL } from 'node:url'
import fs from 'node:fs'
const browser = await chromium.launch()
const page = await browser.newPage({ viewport: { width: 794, height: 1122 } })
await page.emulateMedia({ media: 'print' })
await page.goto(pathToFileURL(process.cwd() + '/docs/plan.html').href)
const check = await page.evaluate(async () => {
  await document.fonts.ready
  await Promise.all(Array.from(document.images, (i) => i.decode()))
  return Array.from(document.querySelectorAll('section'), (s) => {
    const y = s.querySelector('footer').getBoundingClientRect().top
    const bottom = s.querySelector('footer').previousElementSibling.getBoundingClientRect().bottom
    return [s.querySelector('header').innerText, Math.round(y - bottom)]
  })
})
console.log('Footer clearance', check)
fs.mkdirSync('dist', { recursive: true })
await page.pdf({ path: 'dist/plan.pdf', printBackground: true, preferCSSPageSize: true })
await browser.close()
if (check.some(([, x]) => x < 8)) process.exitCode = 1
