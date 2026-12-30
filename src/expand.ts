import {
  at,
  inside,
  key,
  LIMIT,
  MAX_CELLS,
  fresh,
  validate,
  Factory,
  type Design,
  type Deposit,
  type Plan,
  type Position,
} from './sim.ts'

// Find the closest unoccupied footprint. A clear one-cell margin prevents accidental joins.
export function expansion(s: Factory, template: Design, anchor: Position) {
  const b = validate(template)
  if (!b.tiles.length || s.grid.size + b.tiles.length > MAX_CELLS) return
  const veins = new Map(b.rocks.map((t) => [at(t), t.ore]))
  const center = { x: 0, y: 0 },
    unsafe = new Set<number>()
  for (const t of b.tiles) {
    center.x += t.x
    center.y += t.y
  }
  center.x = Math.round(center.x / b.tiles.length)
  center.y = Math.round(center.y / b.tiles.length)
  for (const t of s.w.tiles)
    for (let x = -1; x <= 1; x++) for (let y = -1; y <= 1; y++) unsafe.add(key(t.x + x, t.y + y))
  const x0 = Math.max(-LIMIT, Math.min(LIMIT, anchor.x)),
    y0 = Math.max(-LIMIT, Math.min(LIMIT, anchor.y))
  const xs = b.tiles.map((t) => t.x),
    ys = b.tiles.map((t) => t.y)
  const left = -LIMIT - Math.min(...xs),
    right = LIMIT - Math.max(...xs),
    top = -LIMIT - Math.min(...ys),
    bottom = LIMIT - Math.max(...ys)
  function* candidates() {
    for (let r = 0; r <= 2 * LIMIT; r++) {
      for (let i = -r; i <= r; i++) {
        yield [i, -r]
        if (r) yield [i, r]
        if (Math.abs(i) < r) {
          yield [-r, i]
          yield [r, i]
        }
      }
    }
  }
  outer: for (const [a, bias] of candidates()) {
    const dx = x0 + a - center.x,
      dy = y0 + bias - center.y
    if (dx < left || dx > right || dy < top || dy > bottom) continue
    for (const t of b.tiles) {
      const k = key(t.x + dx, t.y + dy)
      if (unsafe.has(k) || (s.veins.has(k) && t.k === 'mine' && s.veins.get(k) !== veins.get(at(t))))
        continue outer
    }
    const tiles: Plan[] = [],
      rocks: Deposit[] = []
    for (const t of b.tiles) {
      const x = t.x + dx,
        y = t.y + dy,
        k = key(x, y)
      if (!inside(x, y) || unsafe.has(k)) continue outer
      const ore = veins.get(at(t))
      if (s.veins.has(k) && t.k === 'mine' && s.veins.get(k) !== ore) continue outer
      if (t.k === 'mine' && ore && !s.veins.has(k)) rocks.push({ x, y, ore })
      tiles.push({ ...t, x, y })
    }
    if (s.veins.size + rocks.length > MAX_CELLS) continue
    return { rocks, tiles: tiles.map(fresh) }
  }
}
