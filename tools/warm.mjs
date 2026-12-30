import { mega } from '../src/mega.ts'
import { continents } from '../src/continent.ts'
import { Factory, HZ } from '../src/sim.ts'
import { gzipSync } from 'node:zlib'
import fs from 'node:fs'
const warm = {}
fs.mkdirSync('dist/.cache', { recursive: true })
for (const { id, b } of [...mega, ...continents]) {
  const seconds = b.tiles.length >= 10000 ? 180 : id === 'capital' ? 160 : 100
  const source = JSON.stringify([b, seconds, fs.readFileSync('src/sim.ts', 'utf8')])
  const file = 'dist/.cache/' + id
  if (
    fs.existsSync(file + '.json') &&
    fs.existsSync(file + '.key') &&
    fs.readFileSync(file + '.key', 'utf8') === source
  ) {
    warm[id] = fs.readFileSync(file + '.json', 'utf8')
    continue
  }
  const s = new Factory(b)
  s.run(seconds * HZ)
  const idle = s.w.tiles.filter((t) => t.k !== 'sun' && !t.count)
  if (idle.length) throw Error('Idle device ' + id + ' ' + idle.length + ' ' + JSON.stringify(idle[0]))
  warm[id] = gzipSync(JSON.stringify(s.w), { level: 6 }).toString('base64')
  fs.writeFileSync(file + '.json', warm[id])
  fs.writeFileSync(file + '.key', source)
  console.error(id, seconds + 's', s.w.sent)
}
process.stdout.write(JSON.stringify(warm))
