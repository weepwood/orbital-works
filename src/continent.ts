import { City, chip, servo } from './mega.ts'
import { dirs, key, type Item } from './sim.ts'

// Every bay is linked by a working through-belt. Production and destinations
// rotate with the local basis. Coordinates are never decorative placeholders.
function cellWorks(l: City) {
  for (const x of [6, 10]) {
    l.mine(x, 0, 'crystal')
    l.fab(x, 2, 'silicon')
  }
  for (const y of [5, 9]) {
    l.mine(0, y, 'copper')
    l.put(2, y, 'kiln')
    l.fab(4, y, 'coil')
  }
  l.fab(13, 13, 'battery')
  l.fab(16, 11, 'battery')
  l.path([6, 0], [6, 13], [13, 13])
  l.path([10, 0], [10, 11], [16, 11])
  l.path([0, 9], [13, 9], [13, 13])
  l.path([0, 5], [16, 5], [16, 11])
  l.lift(15, 13, 'battery')
  l.put(18, 11, 'fork', { d: 3 })
  l.put(18, 6, 'hub')
  l.put(18, 9, 'arm', { filter: 'battery' })
  l.put(20, 13, 'merge')
  l.path([13, 13], [20, 13])
  l.path([16, 11], [20, 11], [20, 13])
  l.path([18, 11], [18, 6])
  l.path([20, 13], [20, 16])
  for (const x of [1, 3, 14, 16]) l.put(x, 1, 'sun')
}
function chips(l: City) {
  for (const y of [0, 7]) {
    chip(l, y)
    l.path([12, y + 2], [15, y + 2], [15, 6])
  }
  l.put(15, 6, 'merge')
  l.put(17, 6, 'fork')
  l.lift(17, 8, 'chip', true)
  l.put(17, 12, 'hub')
  l.path([15, 6], [20, 6], [20, 16])
  l.path([17, 6], [17, 12])
}
function bay(
  l: City,
  x: number,
  y: number,
  r: number,
  kind: number,
  first = false,
  length = 26,
  port = true,
) {
  const [dx, dy] = dirs[r]
  l.base(x + 16 * dy, y - 16 * dx, r)
  switch (kind % 3) {
    case 0:
      servo(l)
      l.path([14, 6], [20, 6], [20, 16])
      break
    case 1:
      chips(l)
      break
    case 2:
      cellWorks(l)
      break
  }
  l.put(20, 16, 'merge')
  if (port) {
    l.put(23, 16, 'fork')
    l.put(23, 19, 'hub')
    l.path([23, 16], [23, 19])
  }
  l.path([first ? 20 : 0, 16], [length, 16])
}
function orders(l: City, goals: [Item, number][]) {
  l.b.orders = goals.map(([what, qty]) => ({ what, qty }))
}
// A single clockwise square spiral. Adjacent turns stay one bay apart.
function spiral() {
  const l = new City('焰心螺旋城', 'servo', 1000)
  let x = -130,
    y = -130,
    n = 0,
    r = 0
  for (let side = 10; side >= 2; side--) {
    for (let t = 0; t < 2; t++) {
      const [dx, dy] = dirs[r]
      for (let i = 0; i < side; i++) {
        bay(l, x, y, r, (r + side) % 3, n === 0)
        n++
        x += 26 * dx
        y += 26 * dy
      }
      r = (r + 1) % 4
    }
  }
  l.base(0, 0, 0)
  l.put(x, y, 'hub')
  orders(l, [
    ['servo', 5000],
    ['battery', 14000],
    ['chip', 30000],
  ])
  return l.scene('helix', '108 座车间围成连续方螺旋，三类成品顺时针向内运输，每座车间沿途分送。')
}
// Two mirrored district banks, one central southbound trunk with a pair
// of bypasses at every exchange. Each rail has live feed from both shores.
function delta() {
  const l = new City('双翼星河港', 'chip', 2000)
  const rows = [3, 5, 6, 5, 4, 3, 4, 5, 6, 5, 3]
  for (let i = 0; i < rows.length; i++) {
    const y = (i - 5) * 28,
      run = rows[i]
    const gap = 12 + Math.abs(5 - i) * 4
    for (const sign of [1, -1]) {
      for (let j = 0; j < run; j++)
        bay(
          l,
          -sign * (26 * (run - j) + gap),
          y,
          sign === 1 ? 0 : 2,
          (i + (sign === 1 ? 0 : 2)) % 3,
          j === 0,
        )
      l.base(0, 0, 0)
      l.path([-sign * gap, y], [0, y])
    }
    l.put(0, y, 'merge')
    l.put(0, y + 5, 'fork', { d: 1 })
    l.put(-8, y + 9, 'hub')
    l.put(-5, y + 5, 'store', { reserve: 1 })
    l.put(-6, y + 5, 'arm')
    l.path([0, y + 5], [-8, y + 5], [-8, y + 9])
    if (i === rows.length - 1) {
      l.put(0, y + 12, 'hub')
      l.path([0, y], [0, y + 12])
    } else l.path([0, y], [0, y + 28])
  }
  orders(l, [
    ['battery', 6200],
    ['chip', 14500],
    ['servo', 16500],
  ])
  return l.scene('estuary', '两岸厂群从相反方向送货，11 座三向交换站串联成一条中央航道，机械臂侧向卸货。')
}
// An orthogonal switching fabric. Incoming vertical traffic passes under a
// horizontal line before joining a controlled diversion from that same row.
function mesh() {
  const l = new City('万象晶格阵', 'battery', 3000)
  const cols = 12,
    rows = 12,
    pitch = 36
  for (let j = 0; j < rows; j++) {
    const y = -183 + 34 * j
    for (let i = 0; i < cols; i++) {
      const x = -214 + pitch * i
      bay(l, x, y, 0, Math.floor(i / 3) + Math.floor(j / 3), i === 0, 36, false)
      // Replace one normal conveyor with a live diverter. The orthogonal
      // crossing farther along the row is upgraded to a two-level bridge.
      const diverter = l.grid.get(key(x + 26, y))!
      diverter.k = 'fork'
      l.base(x, y, 0)
      l.put(31, 4, 'merge')
      l.path([26, 0], [26, 4], [31, 4])
      l.put(31, 9, 'fork', { d: 1 })
      l.put(25, 9, 'hub')
      l.put(28, 9, 'store', { reserve: 1 })
      l.put(27, 9, 'arm')
      l.path([31, 9], [25, 9])
      if (j > 0) l.path([31, -1], [31, 4])
      if (j < rows - 1) l.path([31, 4], [31, 33])
      else {
        l.put(31, 14, 'hub')
        l.path([31, 4], [31, 14])
      }
      if (i === cols - 1) l.put(36, 0, 'hub')
    }
  }
  orders(l, [
    ['chip', 12000],
    ['servo', 16000],
    ['battery', 35000],
  ])
  return l.scene(
    'matrix',
    '12 条横向干线与 12 条纵向干线逐站交换。144 座车间经跨线桥、合流器和分流器组成同一网络。',
  )
}
export const continents = [spiral(), delta(), mesh()]
