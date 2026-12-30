import fs from 'node:fs'
import { scenes } from '../src/plans.ts'
for (const [i, s] of scenes.entries())
  if (s.id !== 'free')
    fs.writeFileSync(
      'dist/blueprints/' + String(i + 1).padStart(2, '0') + '-' + s.b.name + '.json',
      JSON.stringify(s.b, null, 2) + '\n',
    )
