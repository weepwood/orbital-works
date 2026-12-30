// Drive the actual tour one video frame at a time. No private game state or seeded results.
import { chromium } from 'playwright'
import { pathToFileURL } from 'node:url'
import { spawn } from 'node:child_process'
import { once } from 'node:events'
import fs from 'node:fs'
const preview = process.argv.includes('--preview')
const b = await chromium.launch()
const page = await b.newPage({ viewport: { width: 1440, height: 900 } })
page.on('pageerror', (e) => console.error(e))
await page.addInitScript(() => {
  const frames = []
  window.requestAnimationFrame = (f) => frames.push(f)
  let stamp
  window.advance = (dt) => {
    stamp ??= performance.now()
    stamp += dt
    for (const f of frames.splice(0)) f(stamp)
  }
})
await page.goto(pathToFileURL(process.cwd() + '/dist/index.html').href)
await page.waitForSelector('#load', { state: 'detached' })
await page.evaluate(() => {
  advance(0)
  document.querySelector('[data-do=tour]').click()
})
await page.addStyleTag({ content: '#tour nav{visibility:hidden}' })
const ff = preview
  ? null
  : spawn(
      'ffmpeg',
      [
        '-hide_banner',
        '-loglevel',
        'error',
        '-y',
        '-f',
        'image2pipe',
        '-framerate',
        '24',
        '-vcodec',
        'mjpeg',
        '-i',
        '-',
        '-vcodec',
        'libx264',
        '-threads',
        '4',
        '-pix_fmt',
        'yuv420p',
        '-crf',
        '16',
        '-preset',
        'veryfast',
        '-movflags',
        '+faststart',
        'dist/demo.mp4',
      ],
      { stdio: ['pipe', 'ignore', 'inherit'] },
    )
const cdp = await page.context().newCDPSession(page)
for (let i = 0; i < 960; i++) {
  if (i > 0) await page.evaluate(() => advance(1000 / 24))
  if (preview && i % 96 !== 54) continue
  const r = await cdp.send('Page.captureScreenshot', {
    format: 'jpeg',
    quality: 94,
    optimizeForSpeed: true,
  })
  const frame = Buffer.from(r.data, 'base64')
  if (preview) fs.writeFileSync('dist/tour' + Math.floor(i / 96) + '.jpg', frame)
  else if (!ff.stdin.write(frame)) await once(ff.stdin, 'drain')
  if (i % 96 === 0) console.log(i)
}
if (ff) {
  ff.stdin.end()
  console.log(await once(ff, 'exit'))
}
await b.close()
