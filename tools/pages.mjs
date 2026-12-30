// Only stage public files. Build caches, local screenshots and save data stay outside _site.
import fs from 'node:fs'
import assert from 'node:assert/strict'
import { fileURLToPath } from 'node:url'
import { scenes } from '../src/plans.ts'

process.chdir(fileURLToPath(new URL('../', import.meta.url)))
const copy = (from, to) => fs.copyFileSync(from, '_site/' + to)
const plan = fs.readFileSync('docs/plan.html', 'utf8')
const html = fs.readFileSync('dist/index.html', 'utf8')
assert.ok(html.includes('id="factory"') && !html.includes('/*CODE*/'))
fs.rmSync('_site', { recursive: true, force: true })
fs.mkdirSync('_site/guide/photos', { recursive: true })
fs.mkdirSync('_site/blueprints')
copy('dist/index.html', 'index.html')
copy('docs/plan.html', 'guide/index.html')
const pictures = new Set(Array.from(plan.matchAll(/src="(photos\/[a-z0-9_-]+\.jpg)"/g), (m) => m[1]))
assert.ok(pictures.size > 0)
for (const path of pictures) copy('docs/' + path, 'guide/' + path)

const plans = scenes.filter((s) => s.id !== 'free')
for (const [i, { b }] of plans.entries()) {
  const filename = String(i + 1).padStart(2, '0') + '-' + b.name + '.json'
  assert.ok(!/[\\/]/.test(filename))
  const path = 'blueprints/' + filename
  assert.deepEqual(JSON.parse(fs.readFileSync('dist/' + path, 'utf8')), JSON.parse(JSON.stringify(b)))
  copy('dist/' + path, path)
}
console.log('Pages ready:', plans.length, 'blueprints and', pictures.size, 'guide images')
