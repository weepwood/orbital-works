import { art, surface, random } from './art.ts'
import {
  Factory,
  inventory,
  productOf,
  itemNames,
  delay,
  dirs,
  at,
  key,
  next,
  LIMIT,
  SECTOR,
  type Deposit,
  type Item,
  HZ,
  TRANSIT,
  names,
  hasOutput,
  inside,
  transit,
  type Position,
  type Cell,
  type Plan,
} from './sim.ts'
type Ctx = CanvasRenderingContext2D
const P = 0.577350269,
  S = Math.SQRT2,
  tau = 2 * Math.PI
const colors = { ore: '#55c9ff', copper: '#ff823d', crystal: '#b283ff' }
function glow(c: Ctx, x: number, y: number, r: number, color: string, alpha = 1) {
  const g = c.createRadialGradient(x, y, 0, x, y, r)
  g.addColorStop(0, color)
  g.addColorStop(1, color + '00')
  const pre = c.globalAlpha
  c.globalAlpha *= alpha
  c.fillStyle = g
  c.fillRect(x - r, y - r, 2 * r, 2 * r)
  c.globalAlpha = pre
}
function circle(c: Ctx, x: number, y: number, r: number, color: string, h = r) {
  c.beginPath()
  c.ellipse(x, y, r, h, 0, 0, tau)
  c.fillStyle = color
  c.fill()
}
function rounded(c: Ctx, x: number, y: number, w: number, h: number, r: number, color: string) {
  c.beginPath()
  c.roundRect(x, y, w, h, r)
  c.fillStyle = color
  c.fill()
}
function sprite(c: Ctx, k: string, x: number, y: number, u: number) {
  const s = 2.35 * S * u
  c.drawImage(art[k], x - s / 2, y - s / 2 - 0.26 * S * u * Math.sqrt(2 / 3), s, s)
}
function diamond(c: Ctx, x: number, y: number, u: number, fill: string, edge: string) {
  c.beginPath()
  c.moveTo(x - u, y)
  c.lineTo(x, y - u * P)
  c.lineTo(x + u, y)
  c.lineTo(x, y + u * P)
  c.closePath()
  c.fillStyle = fill
  c.fill()
  c.strokeStyle = edge
  c.lineWidth = 1.5
  c.stroke()
}
function arrow(c: Ctx, x: number, y: number, u: number, d: number, color: string) {
  const [a, b] = dirs[d],
    dx = a - b,
    dy = a + b
  c.save()
  c.translate(x, y)
  c.scale(u, u * P)
  c.rotate(Math.atan2(dy, dx))
  c.beginPath()
  c.moveTo(-0.114, -0.193)
  c.lineTo(0.07, 0)
  c.lineTo(-0.114, 0.193)
  c.lineWidth = 0.077
  c.strokeStyle = '#060912'
  c.lineJoin = 'round'
  c.stroke()
  c.lineWidth = 0.044
  c.strokeStyle = color
  c.stroke()
  c.restore()
}
function belt(c: Ctx, sim: Factory, t: Cell, x: number, y: number, u: number) {
  const ends = [t.d]
  for (let i = 0; i < 4; i++) {
    if (i === t.d) continue
    const n = sim.grid.get(next(t, i))
    if (
      n &&
      hasOutput(n.k) &&
      (next(n, n.d) === at(t) || ((n.k === 'fork' || n.k === 'bridge') && next(n, (n.d + 1) % 4) === at(t)))
    )
      ends.push(i)
  }
  if (ends.length === 1) ends.push((t.d + 2) % 4)
  c.save()
  c.setTransform(
    c
      .getTransform()
      .translate(x, y)
      .multiply(new DOMMatrix([u, u * P, -u, u * P, 0, 0])),
  )
  c.lineCap = 'butt'
  c.lineJoin = 'round'
  function layer(width: number, paint: string, z: number) {
    c.save()
    c.translate(-z, -z)
    c.strokeStyle = paint
    c.lineWidth = width
    c.beginPath()
    for (const d of ends.slice(1)) {
      const a = dirs[d],
        b = dirs[t.d]
      c.moveTo(a[0] * 0.509, a[1] * 0.509)
      c.lineTo(a[0] * 0.32, a[1] * 0.32)
      c.quadraticCurveTo(0, 0, b[0] * 0.32, b[1] * 0.32)
      c.lineTo(b[0] * 0.509, b[1] * 0.509)
    }
    c.stroke()
    c.restore()
  }
  layer(0.79, '#080e18a8', -0.035)
  layer(0.758, '#0c1119', 0.04)
  layer(0.74, '#64768a', 0.079)
  layer(0.68, '#394a5c', 0.081)
  layer(0.58, '#111b27', 0.083)
  layer(0.5, '#304053', 0.083)
  c.translate(-0.085, -0.085)
  for (const d of ends) {
    c.save()
    c.rotate((d * Math.PI) / 2)
    for (let i = 0; i < 4; i++) {
      const dist = 0.16 + 0.098 * i
      c.fillStyle = '#18222f'
      c.fillRect(dist, -0.25, 0.028, 0.5)
      c.fillStyle = '#738597'
      c.fillRect(dist + 0.028, -0.232, 0.009, 0.464)
    }
    for (const i of [-1, 1]) {
      c.fillStyle = '#111a24'
      c.fillRect(0.33, 0.31 * i - 0.048, 0.145, 0.096)
      c.fillStyle = '#eea62d'
      c.fillRect(0.337, 0.31 * i - 0.036, 0.081, 0.072)
      c.fillStyle = '#ffda7d'
      c.fillRect(0.337, 0.31 * i - 0.036, 0.081, 0.013)
      c.fillStyle = '#96a8b8'
      c.fillRect(0.434, 0.31 * i - 0.032, 0.032, 0.064)
    }
    c.restore()
  }
  c.restore()
  arrow(c, x, y - 0.105 * u, u, t.d, '#ffc34d')
}
export const tint: Record<Item, string> = {
  ore: '#67cdff',
  crystal: '#d79aff',
  copper: '#ff9856',
  plate: '#adceff',
  foil: '#ffad5f',
  gear: '#ffce60',
  coil: '#ff9345',
  board: '#39f8ad',
  chip: '#f893ff',
  battery: '#42ffd2',
  servo: '#ff6f5c',
  silicon: '#88afff',
}
const cargo = new Map<string, HTMLCanvasElement>()
function marker(c: Ctx, x: number, y: number, r: number, col: string) {
  let img = cargo.get(col)
  if (!img) {
    img = document.createElement('canvas')
    img.width = img.height = 48
    const g = img.getContext('2d')!
    light(g, 24, 24, 24, col)
    g.fillStyle = col
    g.fillRect(16, 18, 16, 12)
    g.fillStyle = '#fff9'
    g.fillRect(19, 19, 10, 4)
    cargo.set(col, img)
  }
  c.drawImage(img, x - 3 * r, y - 3 * r, r * 6, r * 6)
}
const flares = new Map<string, HTMLCanvasElement>()
function light(c: Ctx, x: number, y: number, size: number, color: string) {
  let img = flares.get(color)
  if (!img) {
    img = document.createElement('canvas')
    img.width = img.height = 48
    const g = img.getContext('2d')!
    glow(g, 24, 24, 24, color, 0.6)
    glow(g, 24, 24, 13, color, 0.68)
    flares.set(color, img)
  }
  c.drawImage(img, x - size, y - size, size * 2, size * 2)
}
function artKey(t: Cell): string {
  return t.k === 'fab'
    ? {
        gear: 'fab',
        board: 'fab',
        coil: 'coilPress',
        silicon: 'clean',
        battery: 'cellWorks',
        servo: 'robot',
      }[productOf(t)]
    : t.k === 'arm'
      ? 'pivot'
      : t.k
}
let terrain: HTMLCanvasElement | undefined
export const laneColors = ['#49e3ff', '#ffbd51', '#ca92ff', '#56ecaa']
export class View {
  // At high altitude the terrain has no useful per-tile relief. Reuse a
  // screen-size star field and terrain instead of resampling on each wheel event.
  space?: HTMLCanvasElement
  ground?: HTMLCanvasElement
  prepareSky() {
    const { width: w, height: h } = this
    if (this.space?.width === w && this.space?.height === h) return
    const sky = (this.space = document.createElement('canvas'))
    const floor = (this.ground = document.createElement('canvas'))
    sky.width = floor.width = w
    sky.height = floor.height = h
    const s = sky.getContext('2d')!,
      g = floor.getContext('2d')!
    const rng = random(3714)
    s.fillStyle = '#080f1b'
    s.fillRect(0, 0, w, h)
    for (let i = 0; i < 760; i++) {
      s.fillStyle = i % 4 ? '#78bfff55' : '#c1e6ffc0'
      s.fillRect(w * rng(), h * rng(), 1, 1)
    }
    glow(s, w * 0.3, h * 0.5, w * 0.43, '#104070', 0.32)
    glow(s, w * 0.7, h * 0.44, w * 0.4, '#123e57', 0.3)
    g.fillStyle = g.createPattern(this.tile, 'repeat')!
    g.fillRect(0, 0, w, h)
    g.fillStyle = '#031124bf'
    g.fillRect(0, 0, w, h)
    glow(g, w * 0.48, h * 0.5, w * 0.5, '#143552', 0.54)
  }
  lanes = false
  skyline?: {
    factory: Factory
    version: number
    raster: HTMLCanvasElement
    unit: number
    left: number
    top: number
  }
  get far() {
    return this.u < 8 && this.sim.grid.size >= 6000
  }
  // Only the static, projection-space industrial layer is baked. Panning
  // and zooming reuse it. All parcels still use the current simulation.
  aerial(c: Ctx) {
    const { sim, u, cx, cy } = this
    let layer = this.skyline
    if (!layer || layer.factory !== sim || layer.version !== sim.revision) {
      const cells = sim.w.tiles
      let left = Infinity,
        right = -Infinity,
        top = Infinity,
        bottom = -Infinity
      for (const t of cells) {
        const a = t.x - t.y,
          b = t.x + t.y
        left = Math.min(left, a)
        right = Math.max(right, a)
        top = Math.min(top, b)
        bottom = Math.max(bottom, b)
      }
      left -= 9
      top -= 14
      right += 9
      bottom += 14
      const unit = Math.min(4.2, 3270 / (right - left), 2100 / ((bottom - top) * P))
      const raster = document.createElement('canvas')
      raster.width = Math.ceil((right - left) * unit)
      raster.height = Math.ceil((bottom - top) * P * unit)
      const g = raster.getContext('2d')!
      const path = new Path2D()
      for (const t of cells) {
        const x = (t.x - t.y - left) * unit,
          y = (t.x + t.y - top) * P * unit
        if (t.k === 'fab' || t.k === 'lab' || t.k === 'hub') {
          const col = t.k === 'lab' ? '#b25aff' : t.k === 'hub' ? '#21f3c6' : tint[productOf(t)]
          g.globalAlpha = 0.54
          light(g, x, y, unit * 6, col)
          g.globalAlpha = 1
        }
        if (!hasOutput(t.k)) continue
        for (let j = 0; j <= (t.k === 'bridge' || t.k === 'fork' ? 1 : 0); j++) {
          const [dx, dy] = dirs[(t.d + j) % 4]
          path.moveTo(x, y)
          path.lineTo(x + (dx - dy) * unit, y + (dx + dy) * P * unit)
        }
      }
      g.lineCap = 'round'
      for (const [width, color] of [
        [1.55, '#1e718094'],
        [0.8, '#6395ae'],
        [0.45, '#142b42'],
      ] as const) {
        g.lineWidth = width * unit
        g.strokeStyle = color
        g.stroke(path)
      }
      for (const t of cells) {
        if (t.k === 'belt') continue
        const x = (t.x - t.y - left) * unit,
          y = (t.x + t.y - top) * P * unit
        const col =
          t.k === 'mine'
            ? colors[sim.veins.get(at(t))!]
            : t.k === 'fab'
              ? tint[productOf(t)]
              : t.k === 'hub'
                ? '#35ffc1'
                : t.k === 'kiln'
                  ? '#ff8822'
                  : t.k === 'lab'
                    ? '#ee76ff'
                    : t.k === 'fork'
                      ? '#fff4b0'
                      : undefined
        if (t.off) g.globalAlpha = 0.35
        if (col && !t.off) light(g, x, y - unit * 0.7, unit * 2.66, col)
        sprite(g, artKey(t), x, y, unit * 1.2)
        if (col) circle(g, x, y - unit * 0.75, unit * 0.48, col)
        g.globalAlpha = 1
      }
      this.skyline = layer = { factory: sim, version: sim.revision, raster, unit, left, top }
    }
    c.drawImage(
      layer.raster,
      cx + layer.left * u,
      cy + layer.top * u * P,
      (layer.raster.width * u) / layer.unit,
      (layer.raster.height * u) / layer.unit,
    )
  }
  owner?: import('./pool.ts').Pool['layout']
  canvas: HTMLCanvasElement
  ctx: Ctx
  base = document.createElement('canvas')
  tile = terrain ?? (terrain = surface())
  width = 0
  height = 0
  ratio = 1
  u = 72
  cx = 0
  cy = 0
  home = 72
  dirty = true
  zones = false
  shown: Cell[] = []
  rocks: Deposit[] = []
  heat = false
  labels = true
  grid = true
  selected?: Cell
  hover?: Position
  ghost?: Plan
  bad = false
  erase = false
  showDirs = false
  constructor(
    c: HTMLCanvasElement,
    public sim: Factory,
  ) {
    this.canvas = c
    this.ctx = c.getContext('2d', { alpha: false })!
  }
  size() {
    this.ratio = Math.min(window.devicePixelRatio || 1, 2)
    this.width = this.canvas.clientWidth
    this.height = this.canvas.clientHeight
    this.canvas.width = this.base.width = this.width * this.ratio
    this.canvas.height = this.base.height = this.height * this.ratio
    this.fit()
  }
  fit() {
    const list = this.sim.w.career
      ? [...this.sim.w.rocks, ...this.sim.w.tiles]
      : this.sim.w.tiles.length
        ? this.sim.w.tiles
        : this.sim.w.rocks.slice(0, 3)
    const a = list.length ? list.map((t) => t.x - t.y) : [-8, 8],
      b = list.length ? list.map((t) => t.x + t.y) : [-6, 6]
    const l = Math.min(...a),
      r = Math.max(...a),
      t = Math.min(...b),
      d = Math.max(...b)
    const w = this.width,
      h = this.height,
      small = w < 700,
      short = h < 570
    const top = short ? 55 : small ? 145 : 80,
      btm = short ? 95 : small ? 122 : 146
    const span = Math.max(165, h - top - btm)
    this.u = this.home = Math.max(
      0.12,
      Math.min(122, (w - (small ? 14 : 62)) / (r - l + 2.85), span / ((d - t) * P + 2.48)),
    )
    if (this.sim.w.tiles.length >= 50 && !small && !short) this.u = this.home = this.u * 0.965
    this.cx = w * 0.5 - ((l + r) * this.u) / 2
    this.cy = top + span / 2 - ((d + t) * this.u * P) / 2 + 0.39 * this.u
    this.dirty = true
  }
  zoom(f: number, x = this.width / 2, y = this.height / 2) {
    const desired = Math.max(0.14, Math.min(170, this.u * f))
    this.cx = x + ((this.cx - x) * desired) / this.u
    this.cy = y + ((this.cy - y) * desired) / this.u
    this.u = desired
    this.dirty = true
  }
  pos(p: Position) {
    return [this.cx + (p.x - p.y) * this.u, this.cy + (p.x + p.y) * P * this.u]
  }
  where(x: number, y: number) {
    const a = (x - this.cx) / this.u,
      b = (y - this.cy) / (P * this.u)
    return { x: Math.round((a + b) * 0.5), y: Math.round((b - a) * 0.5) }
  }
  hit(x: number, y: number) {
    const first = this.where(x, y)
    if (!inside(first.x, first.y)) return first
    if (this.sim.grid.has(at(first)) && this.sim.grid.get(at(first))?.k !== 'belt') return first
    const high = this.where(x, y + this.u * 0.66)
    const c = this.sim.grid.get(at(high))
    if (c && c.k !== 'belt' && c.k !== 'fork') {
      const [a, b] = this.pos(c)
      if (Math.abs(a - x) < this.u * 0.69 && b - y < this.u * 1.15) return high
    }
    return first
  }
  center(p: Position, u = this.u) {
    this.u = u
    this.cx = this.width * 0.5 - (p.x - p.y) * u
    this.cy = this.height * 0.47 - (p.x + p.y) * P * u
    this.dirty = true
  }
  backdrop(c: Ctx) {
    const { width: w, height: h, cx, cy, u, sim } = this
    c.save()
    c.setTransform(this.ratio, 0, 0, this.ratio, 0, 0)
    c.fillStyle = '#0b1119'
    c.fillRect(0, 0, w, h)
    if (this.far) {
      this.prepareSky()
      c.drawImage(this.space!, 0, 0, w, h)
    }
    const q = sim.boundary + 0.5
    c.beginPath()
    c.moveTo(cx - q * 2 * u, cy)
    c.lineTo(cx, cy - q * 2 * P * u)
    c.lineTo(cx + q * 2 * u, cy)
    c.lineTo(cx, cy + q * 2 * P * u)
    c.closePath()
    c.clip()
    if (this.far) c.drawImage(this.ground!, 0, 0, w, h)
    else {
      c.save()
      c.translate(cx, cy)
      const z = Math.max(0.61, u / 72)
      c.scale(z, z)
      c.fillStyle = c.createPattern(this.tile, 'repeat')!
      c.fillRect(-cx / z, -cy / z, w / z, h / z)
      c.restore()
    }
    const a = this.where(0, 0),
      b = this.where(w, h),
      e = this.where(w, 0),
      g = this.where(0, h)
    const lo = Math.max(-sim.boundary, a.x - 5),
      hi = Math.min(sim.boundary, b.x + 5)
    const left = Math.max(-sim.boundary, e.y - 5),
      right = Math.min(sim.boundary, g.y + 5)
    const shown: Cell[] = (this.shown = []),
      rocks: Deposit[] = (this.rocks = [])
    for (const z of sim.sectors.values()) {
      if ((z.x + 1) * SECTOR < lo || z.x * SECTOR > hi || (z.y + 1) * SECTOR < left || z.y * SECTOR > right)
        continue
      for (const i of z.indices) {
        const t = sim.w.tiles[i],
          [x, y] = this.pos(t)
        if (x > -2 * u && x < w + 2 * u && y > -u && y < h + 3 * u) shown.push(t)
      }
      rocks.push(...z.rocks)
    }
    if (!this.far) shown.sort((a, b) => a.x + a.y - b.x - b.y)
    if (this.grid || this.showDirs || this.zones) {
      const stride = this.zones ? SECTOR : u < 3 ? 16 : u < 8 ? 4 : u < 18 ? 2 : 1
      c.lineWidth = this.zones ? 1.3 : 1
      c.strokeStyle = this.zones
        ? '#79dcff88'
        : this.showDirs
          ? '#add6fd43'
          : u < 18
            ? '#9dc5e810'
            : '#9dc5e81a'
      c.beginPath()
      for (
        let i = Math.floor(Math.min(lo, left) / stride) * stride - 0.5;
        i <= Math.max(hi, right) + 1;
        i += stride
      ) {
        c.moveTo(cx + (i + q) * u, cy + (i - q) * u * P)
        c.lineTo(cx + (i - q) * u, cy + (i + q) * u * P)
        c.moveTo(cx - (i + q) * u, cy + (i - q) * u * P)
        c.lineTo(cx - (i - q) * u, cy + (i + q) * u * P)
      }
      c.stroke()
    }
    if (this.far) {
      this.aerial(c)
      for (const t of rocks)
        if (!sim.grid.has(at(t))) {
          const [x, y] = this.pos(t)
          circle(c, x, y, Math.max(1, u * 0.7), colors[t.ore])
        }
    } else {
      if (u < 22) {
        c.fillStyle = '#04152766'
        c.fillRect(0, 0, w, h)
        for (const z of sim.sectors.values()) {
          const [x, y] = this.pos({ x: z.x * 16 + 7.5, y: z.y * 16 + 7.5 })
          if (z.indices.length) glow(c, x, y, 18 * u, '#2991ae', 0.12)
        }
      }
      if (u >= 16)
        for (let i = lo; i <= hi; i++)
          for (let j = left; j <= right; j++) {
            const x = cx + (i - j) * u,
              y = cy + (i + j) * P * u
            if (x < -3 * u || x > w + 3 * u || y < -2 * u || y > h + 2 * u) continue
            const rnd = random(Math.imul(key(i, j), 7919) + 5969)
            const r = rnd(),
              a = rnd(),
              b = rnd(),
              m = rnd()
            if (this.grid && u > 30 && i % 2 === 0 && j % 2 === 0) {
              c.fillStyle = '#bacde947'
              c.fillRect(x - 3, y - P * u - 0.5, 6, 1)
              c.fillRect(x - 0.5, y - P * u - 2, 1, 4)
            }
            if (sim.grid.has(key(i, j)) || sim.veins.has(key(i, j))) continue
            if (r < 0.13) {
              const s = (0.29 + a * 0.74) * u
              circle(c, x, y, s * 0.6, '#0d1a2777', s * 0.32)
              c.drawImage(art.rock3, x - s * 0.56, y - s * 0.6, s * 1.12, s * 1.12)
            } else if (r < 0.27) {
              for (let k = 0; k < 7; k++) {
                const rad = (0.025 + ((a * k) % 1) * 0.056) * u
                const tx = x + Math.cos(36 * k * m) * u * b * 0.53,
                  ty = y + Math.sin(36 * k * m) * u * b * 0.32
                circle(c, tx, ty, rad, '#101927', rad * 0.64)
                circle(c, tx, ty - rad * 0.35, rad * 0.77, '#3a4752', rad * 0.42)
              }
            }
          }
      for (const p of rocks) {
        const [x, y] = this.pos(p),
          color = colors[p.ore]
        if (x < -2 * u || x > w + 2 * u || y < -2 * u || y > h + 2 * u) continue
        if (u < 16) {
          light(c, x, y, u * 1.7, color)
          if (!sim.grid.has(at(p))) circle(c, x, y, u * 0.58, color, u * 0.36)
          continue
        }
        glow(c, x, y, 2 * u, color, 0.24)
        const rng = random(at(p) + 3872)
        for (let j = 0; j < 15; j++) {
          const size = (0.38 + rng() * 0.92) * u,
            angle = (tau * j) / 15
          const r = j < 4 ? 0.6 : 0.84 + rng() * 0.72
          const a = x + Math.cos(angle) * u * r,
            b = y + Math.sin(angle) * u * r * P
          if (j >= 4 && sim.grid.has(at(this.where(a, b)))) continue
          circle(c, a, b, size * 0.451, '#101621ac', size * 0.214)
          c.drawImage(
            art['rock' + ['ore', 'copper', 'crystal'].indexOf(p.ore)],
            a - size / 2,
            b - size * 0.54,
            size,
            size,
          )
        }
        if (!sim.grid.has(at(p))) diamond(c, x, y, u, color + '23', color)
      }
      if (u < 21) {
        for (const [width, color] of [
          [0.78, '#091424'],
          [0.63, '#547790'],
          [0.48, '#192a3e'],
        ] as const) {
          c.strokeStyle = color
          c.lineWidth = Math.max(0.65, width * u)
          c.lineCap = 'round'
          c.beginPath()
          for (const t of shown) {
            if (!hasOutput(t.k)) continue
            const [x, y] = this.pos(t)
            for (let j = 0; j <= (t.k === 'bridge' || t.k === 'fork' ? 1 : 0); j++) {
              const d = (t.d + j) % 4,
                [dx, dy] = dirs[d]
              const l = sim.grid.has(next(t, d)) ? 1 : 0.48
              c.moveTo(x, y)
              c.lineTo(x + (dx - dy) * l * u, y + (dx + dy) * l * u * P)
            }
          }
          c.stroke()
        }
        c.lineCap = 'butt'
      }
      for (const t of shown) {
        const [x, y] = this.pos(t)
        if (t.k === 'belt') {
          if (u >= 21) belt(c, sim, t, x, y, u)
        } else {
          glow(c, x, y, u * 1.34, '#00050a', 0.82)
          circle(c, x + u * 0.083, y + 0.06 * u, 0.86 * u, '#0208128a', 0.48 * u)
        }
      }
      if (u < 15)
        for (const t of shown) {
          if (t.k === 'belt') continue
          const [x, y] = this.pos(t)
          const col =
            t.k === 'hub'
              ? '#45ffcf'
              : t.k === 'kiln'
                ? '#ff7616'
                : t.k === 'mine'
                  ? colors[sim.veins.get(at(t))!]
                  : t.k === 'lab'
                    ? '#dd76ff'
                    : t.k === 'fab'
                      ? tint[productOf(t)]
                      : t.k === 'arm'
                        ? '#ff7f36'
                        : undefined
          if (col && !t.off) light(c, x, y - u * 0.6, u * 1.65, col)
          if (t.off) c.globalAlpha = 0.5
          sprite(c, artKey(t), x, y, u * 1.08)
          if (col && !t.off) circle(c, x, y - u * 0.88, Math.max(0.72, u * 0.14), col)
          c.globalAlpha = 1
        }
    }
    if (this.lanes && this.owner) {
      const { parts, crossings } = this.owner
      parts.forEach((lane, i) => {
        c.fillStyle = laneColors[i] + '99'
        c.beginPath()
        for (const j of lane.indices) {
          const [x, y] = this.pos(sim.w.tiles[j])
          if (x < -u || x > w + u || y < -u || y > h + u) continue
          if (u < 8) c.rect(x - u * 0.65, y - u * 0.47, u * 1.3, u * 0.94)
          else {
            c.moveTo(x - u, y)
            c.lineTo(x, y - u * P)
            c.lineTo(x + u, y)
            c.lineTo(x, y + u * P)
            c.closePath()
          }
        }
        c.fill()
      })
      for (const j of crossings) {
        const [x, y] = this.pos(sim.w.tiles[j])
        if (x < -u || x > w + u || y < -u || y > h + u) continue
        diamond(c, x, y, Math.max(u, 4), '#fff29262', '#fffbbf')
      }
    }
    c.restore()
    this.dirty = false
  }
  draw(f = 0) {
    const c = this.ctx,
      { width: w, height: h, u, sim, selected, hover } = this
    if (this.skyline && this.skyline.factory !== sim) this.skyline = undefined
    if (this.dirty) this.backdrop(this.base.getContext('2d')!)
    c.setTransform(1, 0, 0, 1, 0, 0)
    c.drawImage(this.base, 0, 0)
    c.setTransform(this.ratio, 0, 0, this.ratio, 0, 0)
    const time = (sim.w.tick + f) / HZ
    if (selected) diamond(c, ...this.point(selected), u, '#ffbd4238', '#ffd470')
    if (hover && inside(hover.x, hover.y)) {
      const col = this.erase || this.bad ? '#ff8770' : this.ghost ? '#54f4be' : '#cfdded'
      diamond(c, ...this.point(hover), u, col + '24', col)
    }
    const shown = this.shown
    // At regional scale the distance travelled in one step is subpixel.
    // Rasterise each moving item into a single physical dot instead of a sprite.
    const distant = this.far
    if (distant) {
      const r = this.ratio,
        side = Math.max(1, Math.round(r * u * 0.7))
      let last = ''
      for (const t of shown) {
        if (t.k !== 'belt' || !t.out) continue
        const frac = Math.min(1, (t.prog + (t.off ? 0 : f)) / TRANSIT),
          d = dirs[frac < 0.5 ? t.from : t.d]
        const k = Math.abs(frac - 0.5)
        const x = this.cx + (t.x - t.y + (d[0] - d[1]) * k) * u
        const y = this.cy + (t.x + t.y + (d[0] + d[1]) * k) * P * u
        if (last !== t.out) {
          last = t.out
          c.fillStyle = tint[t.out]
        }
        c.fillRect(Math.round(x * r - side / 2) / r, Math.round(y * r - side / 2) / r, side / r, side / r)
      }
    }
    if (!distant)
      for (const t of shown) {
        if (t.k !== 'belt') continue
        let [x, y] = this.pos(t)
        if (!t.out) continue
        const frac = Math.min(1, (t.prog + (t.off ? 0 : f)) / TRANSIT)
        const d = dirs[frac < 0.5 ? t.from : t.d],
          k = Math.abs(frac - 0.5)
        x += (d[0] - d[1]) * u * k
        y += (d[0] + d[1]) * P * u * k
        if (u < 21) {
          const col = tint[t.out],
            yy = y - u * 0.13,
            r = Math.max(0.75, u * 0.22)
          marker(c, x, yy, r, col)
          continue
        }
        circle(c, x, y - u * 0.142, 0.285 * u, '#080e17ba', 0.136 * u)
        const size = 0.68 * u
        c.drawImage(art[t.out], x - size / 2, y - size / 2 - u * 0.253, size, size)
      }
    if (!distant)
      for (const t of shown) {
        if (t.k === 'belt') continue
        const [x, y] = this.pos(t)
        if (u < 15) {
          if (t.k === 'hub' && !t.off) {
            const z = sim.w.tick - t.stamp
            if (z < 18) light(c, x, y - u, u * (1.8 - z / 18), '#45ffcf')
          }
          if (t.k === 'bridge' && u >= 7) this.crossing(c, t, x, y, f)
          continue
        }
        if (t.off) c.globalAlpha = 0.5
        const k = artKey(t)
        if (t.k === 'bridge') {
          c.save()
          c.translate(x, y)
          c.scale(t.d % 2 ? -1 : 1, 1)
          sprite(c, k, 0, 0, u)
          c.restore()
          this.crossing(c, t, x, y, f)
        } else sprite(c, k, x, y, u)
        if (t.k === 'store') {
          const q = inventory(t)
          rounded(c, x - u * 0.365, y - u * 0.2, u * 0.73, u * 0.096, 2, '#081929')
          if (q)
            rounded(
              c,
              x - u * 0.35,
              y - u * 0.18,
              (u * 0.7 * q) / 32,
              u * 0.054,
              2,
              q === 32 ? '#ff915a' : '#59edff',
            )
        }
        if (t.k === 'fork' && t.filter)
          c.drawImage(art[t.filter], x - u * 0.27, y - u * 0.78, u * 0.54, u * 0.54)
        if (t.k === 'fab' && productOf(t) === 'gear')
          c.drawImage(art.gear, x - u * 0.19, y - u * 0.99, u * 0.38, u * 0.38)
        c.globalAlpha = 1
        if (!t.off) this.effects(c, t, x, y, time)
      }
    if (u >= 8) for (const t of shown) if (t.k === 'arm') this.robot(c, t, ...this.point(t), f)
    if (this.heat) {
      for (const t of shown) {
        if (t.k === 'sun') continue
        const [x, y] = this.pos(t),
          q = sim.flow(t),
          stat = sim.status(t)
        const col =
          t.off || stat === '出口堵塞' || stat === '满仓'
            ? '#ff5738'
            : q === 0
              ? '#e6ae66'
              : q < 7
                ? '#32aeff'
                : '#2ef8ad'
        if (distant) {
          c.fillStyle = col
          c.fillRect(x - u / 2, y - u * 0.35, u, u * 0.7)
          continue
        }
        diamond(c, x, y, u * 0.94, col + '44', col + 'b0')
        if (u >= 26) {
          rounded(c, x - 13, y - 10, 26, 20, 4, '#0a1522ef')
          c.textAlign = 'center'
          c.font = 'bold 12px monospace'
          c.fillStyle = col
          c.fillText(String(q), x, y + 4)
        }
      }
    }
    if (this.ghost) {
      const p = this.ghost,
        [x, y] = this.pos(p)
      c.globalAlpha = this.bad ? 0.39 : 0.73
      if (p.k === 'belt') belt(c, sim, p as Cell, x, y, u)
      else sprite(c, p.k, x, y, u)
      c.globalAlpha = 1
    }
    if (!distant) {
      const vignette = c.createRadialGradient(
        w / 2,
        h * 0.49,
        Math.min(w, h) * 0.25,
        w / 2,
        h * 0.49,
        Math.max(w, h) * 0.65,
      )
      vignette.addColorStop(0, '#040d1600')
      vignette.addColorStop(0.61, '#040b1638')
      vignette.addColorStop(1, '#03070ee6')
      c.fillStyle = vignette
      c.fillRect(0, 0, w, h)
    }
    if (!distant)
      for (const t of shown) {
        const [x, y] = this.pos(t)
        const pointed = hover && at(hover) === at(t)
        if (
          (this.labels || pointed || selected === t) &&
          !this.heat &&
          !this.showDirs &&
          t.k !== 'belt' &&
          ((u >= 38 &&
            (sim.w.tiles.length < 50 || u > 72 || ['mine', 'lab', 'hub', 'fab'].includes(t.k))) ||
            pointed ||
            selected === t)
        )
          this.tag(c, t, x, y)
        if (((this.showDirs && u >= 22) || pointed || selected === t) && hasOutput(t.k))
          this.direction(c, t, x, y)
      }
    if (this.zones && u >= 5) {
      c.font = 'bold 11px monospace'
      c.textAlign = 'center'
      for (const z of sim.sectors.values()) {
        if (!z.indices.length) continue
        const [x, y] = this.pos({ x: z.x * 16 + 7.5, y: z.y * 16 + 7.5 })
        rounded(c, x - 32, y - 11, 64, 22, 5, '#071824db')
        c.fillStyle = '#96eaff'
        c.fillText(z.x + ' / ' + z.y, x, y + 4)
      }
    }
    if (u >= 28)
      for (const t of this.rocks) {
        if (sim.grid.has(at(t)) || u < 28) continue
        const [x, y] = this.pos(t),
          color = colors[t.ore]
        if (x < 0 || x > w || y < 0 || y > h) continue
        rounded(c, x - 24, y - 11, 48, 22, 4, '#0b1321eb')
        c.textAlign = 'center'
        c.fillStyle = color
        c.font = 'bold 12px sans-serif'
        c.fillText({ ore: '铁矿', copper: '铜矿', crystal: '紫晶' }[t.ore], x, y + 4)
      }
    if (this.ghost && hasOutput(this.ghost.k)) this.direction(c, this.ghost, ...this.point(this.ghost))
  }
  point(p: Position) {
    return this.pos(p) as [number, number]
  }
  direction(c: Ctx, t: Plan, x: number, y: number) {
    for (const d of t.k === 'fork' || t.k === 'bridge' ? [t.d, (t.d + 1) % 4] : [t.d]) {
      const [a, b] = dirs[d],
        r = this.u * 0.52
      const xx = x + (a - b) * r,
        yy = y + (a + b) * r * P - this.u * 0.125
      circle(c, xx, yy, Math.max(9, this.u * 0.15), '#141c29f5')
      arrow(c, xx, yy, Math.max(38, this.u * 0.65), d, '#ffcd57')
    }
  }
  crossing(c: Ctx, t: Cell, x: number, y: number, f: number) {
    const u = this.u
    for (const i of [1, 0]) {
      const d = (t.d + i) % 4,
        good = i ? t.aux : t.out,
        step = i ? t.auxProg : t.prog
      const frac = Math.min(1, (step + (t.off ? 0 : f)) / TRANSIT) - 0.5
      const [a, b] = dirs[d]
      if (!i) arrow(c, x, y - u * 0.57, u * 0.86, d, '#ffc75b')
      if (!good || (i && Math.abs(frac) < 0.26)) continue
      const xx = x + (a - b) * u * frac,
        yy = y + (a + b) * u * frac * P - u * (i ? 0.23 : 0.7)
      c.drawImage(art[good], xx - u * 0.32, yy - u * 0.32, u * 0.64, u * 0.64)
    }
  }
  robot(c: Ctx, t: Cell, x: number, y: number, f: number) {
    const u = this.u
    const p = t.out
      ? Math.min(1, (t.prog + (t.off ? 0 : f)) / delay('arm'))
      : Math.max(0, (t.wait - (t.off ? 0 : f)) / 6)
    const sweep = -Math.cos(Math.PI * p),
      rise = Math.sin(Math.PI * p)
    const a = (t.d * Math.PI) / 2 + Math.PI / 4,
      dx = Math.cos(a) * 1.414,
      dy = Math.sin(a) * 0.8165
    c.save()
    c.translate(x, y)
    c.scale(u, u)
    if (t.off) c.globalAlpha = 0.5
    const ex = dx * 0.17 * sweep - dy * 0.12,
      ey = -1.09 + 0.18 * dy * sweep - 0.19 * rise
    const tx = dx * 0.71 * sweep,
      ty = dy * 0.71 * sweep - 0.69 - 0.27 * rise
    function rod(a: number, b: number, x: number, y: number, r: number, color: string) {
      c.lineCap = 'round'
      c.beginPath()
      c.moveTo(a, b)
      c.lineTo(x, y)
      for (const [width, shade] of [
        [r + 0.065, '#101923'],
        [r, color],
        [r * 0.34, '#ffae5d'],
      ] as const) {
        c.lineWidth = width
        c.strokeStyle = shade
        c.stroke()
      }
    }
    rod(0, -0.5, ex, ey, 0.185, '#e64624')
    rod(ex, ey, tx, ty, 0.145, '#eb5523')
    for (const [xx, yy] of [
      [0, -0.5],
      [ex, ey],
      [tx, ty],
    ]) {
      circle(c, xx, yy, 0.119, '#131b2c')
      circle(c, xx, yy - 0.01, 0.082, '#9baac0')
      circle(c, xx, yy - 0.01, 0.045, '#192336')
    }
    for (const i of [-1, 1]) rod(tx + i * 0.05, ty + 0.06, tx + i * 0.16, ty + 0.251, 0.05, '#ffc155')
    if (t.out) c.drawImage(art[t.out], tx - 0.23, ty + 0.03, 0.46, 0.46)
    c.restore()
  }
  effects(c: Ctx, t: Cell, x: number, y: number, time: number) {
    const u = this.u,
      z = this.sim.w.tick - t.stamp
    if (t.k === 'kiln' && (t.prog || z < 28)) {
      glow(c, x + 0.09 * u, y - 0.836 * u, u * (0.72 + 0.07 * Math.sin(time * 13)), '#ff6810', 0.41)
      for (let i = 0; i < 6; i++) {
        const f = (time * 0.66 + i * 0.168) % 1
        circle(
          c,
          x - u * (0.22 + 0.42 * f + 0.06 * Math.sin(time + i)),
          y - u * (1.36 + 0.81 * f),
          u * (0.063 + 0.125 * f),
          'rgba(168,189,210,' + 0.22 * (1 - f) + ')',
        )
        const p = (time * 1.58 + i * 0.195) % 1
        circle(
          c,
          x + u * (0.07 + 0.24 * Math.sin(i * 9 + p)),
          y - u * (0.925 + 0.58 * p),
          u * 0.019 * (1 - p),
          '#ffc24d',
        )
      }
    }
    if (t.k === 'mine' && t.prog) {
      glow(c, x + 0.578 * u, y - u * 0.112, u * 0.25, '#65eaff', 0.25 + 0.23 * Math.sin(time * 26))
      for (let i = 0; i < 5; i++) {
        const p = (time * 2.6 + i * 0.216) % 1
        circle(
          c,
          x + (0.56 + Math.cos(i * 12) * p * 0.36) * u,
          y - u * (0.11 + Math.sin(p * 3) * 0.2),
          0.022 * u * (1 - p),
          '#fff4bd',
        )
      }
    }
    if (t.k === 'lab' && (t.prog || z < 30)) {
      glow(c, x, y - 1.1 * u, u * 0.72, '#c163ff', 0.43)
      const a = time * 3
      circle(c, x + Math.cos(a) * 0.43 * u, y - u * (1.1 + Math.sin(a) * 0.25), u * 0.044, '#fff3ff')
    }
    if (t.k === 'fab' && t.prog) {
      const col = {
        gear: '#ffce52',
        coil: '#ff7523',
        battery: '#13ffaa',
        servo: '#ff5733',
        silicon: '#62bbff',
        board: '#36ffbe',
      }[productOf(t)]
      glow(c, x, y - 0.92 * u, 0.58 * u, col, 0.36 + 0.15 * Math.sin(time * 13))
      if (t.product === 'silicon' || t.product === 'servo') {
        const a = time * 5
        circle(c, x + Math.cos(a) * 0.31 * u, y - u * (1.09 + 0.18 * Math.sin(a)), u * 0.032, '#fbffff')
      }
    }
    if (t.k === 'hub' && z < 16) {
      c.globalAlpha = 1 - z / 16
      c.font = 'bold 15px monospace'
      c.textAlign = 'center'
      c.fillStyle = '#7bffd6'
      c.fillText('+1', x + u * 0.47, y - u * (0.83 + z / 20))
      c.globalAlpha = 1
    }
  }
  tag(c: Ctx, t: Cell, x: number, y: number) {
    const u = this.u,
      stat = this.sim.status(t),
      active = stat !== '停机' && stat !== '出口堵塞' && stat !== '等待进料' && stat !== '供电不足'
    const label =
      t.k === 'mine'
        ? { ore: '铁矿', copper: '铜矿', crystal: '紫晶' }[this.sim.veins.get(at(t))!] + '开采'
        : t.k === 'fab'
          ? itemNames[productOf(t)]
          : t.k === 'store'
            ? '仓库 ' + inventory(t) + '/32'
            : names[t.k]
    const size = u > 64 ? 12 : u > 44 ? 11 : 10
    c.font = '600 ' + size + 'px system-ui,sans-serif'
    c.textAlign = 'center'
    const w = Math.ceil(c.measureText(label).width) + 29,
      h = 23
    x = Math.round(x)
    y = Math.round(y + u * 0.53)
    const col = active ? '#57edb0' : t.off ? '#fe7267' : '#ffc75b'
    rounded(c, x - w / 2, y - h / 2, w, h, 5, '#0a101aeb')
    c.strokeStyle = t === this.selected ? '#ffca61' : '#506070af'
    c.lineWidth = 1
    c.stroke()
    circle(c, x - w / 2 + 11, y, 3, col)
    c.fillStyle = '#eef4fb'
    c.fillText(label, x + 6, y + 4)
    const r = this.sim.recipe(t)
    if (r && t.prog) rounded(c, x - w / 2 + 4, y + h / 2 - 1, ((w - 8) * t.prog) / r.t, 2, 1, col)
  }
}
