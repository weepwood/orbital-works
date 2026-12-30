import { build } from 'esbuild'
import fs from 'node:fs'
import { fileURLToPath } from 'node:url'
import { execFileSync } from 'node:child_process'
process.chdir(fileURLToPath(new URL('../', import.meta.url)))
const read = (f) => fs.readFileSync(f, 'utf8')
const assets = {}
for (const file of fs.readdirSync('art').filter((x) => x.endsWith('.png'))) {
  assets[file.slice(0, -4)] = 'data:image/png;base64,' + fs.readFileSync('art/' + file).toString('base64')
}
const warm = execFileSync(process.execPath, ['--experimental-strip-types', 'tools/warm.mjs'], {
  maxBuffer: 16 * 1024 * 1024,
  encoding: 'utf8',
})
const worker = (
  await build({
    entryPoints: ['src/worker.ts'],
    bundle: true,
    format: 'iife',
    minify: true,
    target: 'es2022',
    write: false,
  })
).outputFiles[0].text
const js = (
  await build({
    entryPoints: ['src/app.ts'],
    bundle: true,
    format: 'iife',
    minify: true,
    target: 'es2022',
    write: false,
    define: { WARM: warm, WORKER_SOURCE: JSON.stringify(worker), ASSETS: JSON.stringify(assets) },
  })
).outputFiles[0].text
const html = read('src/index.html')
  .replace('/*STYLE*/', () => read('src/style.css'))
  .replace('/*CODE*/', () => js.replaceAll('</script', '<\\/script'))
fs.mkdirSync('dist/blueprints', { recursive: true })
fs.writeFileSync('dist/index.html', html)
execFileSync(process.execPath, ['--experimental-strip-types', 'tools/export.mjs'])
console.log('Built dist/index.html and dist/blueprints')
