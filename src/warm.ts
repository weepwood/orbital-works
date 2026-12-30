import { Factory, HZ, type World } from './sim.ts'
declare const WARM: Record<string, string>
const snapshots = new Map<string, string>()
// Pre-warm through the same simulation during the build, compressing the large
// saves for file://. Browsers without gzip streams can reconstruct on demand.
export const prepared = Promise.all(
  Object.entries(WARM).map(async ([id, encoded]) => {
    try {
      const raw = atob(encoded)
      const bytes = new Uint8Array(raw.length)
      for (let i = 0; i < bytes.length; i++) bytes[i] = raw.charCodeAt(i)
      const stream = new Blob([bytes]).stream().pipeThrough(new DecompressionStream('gzip'))
      snapshots.set(id, await new Response(stream).text())
    } catch {}
  }),
)
export function startLine(s: Factory, id: string) {
  const json = snapshots.get(id)
  if (json) s.restore(JSON.parse(json) as World)
  else s.run((s.grid.size >= 10000 ? 180 : id === 'capital' ? 160 : s.grid.size > 50 ? 80 : 30) * HZ)
}
