import { MAX_CELLS } from '../src/sim.ts'
export const stress = {
  name: '满载建造区',
  v: 2,
  rocks: [],
  tiles: [],
  orders: [{ what: 'plate', qty: 99999 }],
}
for (let i = 0; i < MAX_CELLS; i++) {
  const x = (i % 450) - 225,
    y = Math.floor(i / 450) - 36,
    j = i % 15
  const k =
    j === 0
      ? 'mine'
      : j === 3
        ? 'kiln'
        : j === 13 || i === MAX_CELLS - 1
          ? 'hub'
          : j === 14
            ? 'sun'
            : 'belt'
  stress.tiles.push({ x, y, k, d: 0 })
  if (!j) stress.rocks.push({ x, y, ore: 'ore' })
}
