declare const ASSETS: Record<string, string>
export const art: Record<string, HTMLImageElement> = {}
export const preload = Promise.all(
  Object.entries(ASSETS).map(async ([key, url]) => {
    const img = (art[key] = new Image())
    img.src = url
    await img.decode()
  }),
)
export const src = (key: string) => ASSETS[key]
export const pic = (key: string) => `<img alt="" draggable="false" src="${src(key)}">`
export function random(seed: number) {
  return () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0
    return seed / 4294967296
  }
}
export function surface() {
  const size = 512,
    tile = document.createElement('canvas')
  tile.width = size
  tile.height = size
  const ctx = tile.getContext('2d')!,
    rng = random(2387)
  const pixels = ctx.createImageData(size, size),
    light = new Float32Array(size * size)
  for (let n = 4; n <= 256; n *= 2) {
    const noise = Array.from({ length: n * n }, () => rng() - 0.5)
    const f = (x: number, y: number) => noise[(x % n) + (y % n) * n]
    for (let y = 0; y < size; y++)
      for (let x = 0; x < size; x++) {
        const a = (x * n) / size,
          b = (y * n) / size,
          i = a | 0,
          j = b | 0,
          l = a - i,
          t = b - j
        light[x + y * size] +=
          (((f(i, j) * (1 - l) + f(i + 1, j) * l) * (1 - t) +
            (f(i, j + 1) * (1 - l) + f(i + 1, j + 1) * l) * t) *
            13) /
          n ** 0.2
      }
  }
  for (let i = 0; i < light.length; i++) {
    const c = light[i] + rng() * 4.5 - 2
    pixels.data.set([34 + c, 45 + c * 1.1, 55 + c * 1.3, 255], i * 4)
  }
  ctx.putImageData(pixels, 0, 0)
  for (let i = 0; i < 520; i++) {
    const x = rng() * size,
      y = rng() * size,
      r = 0.3 + rng() ** 4 * 2
    ctx.fillStyle = '#0e161e66'
    ctx.fillRect(x, y, r, r * 0.72)
    ctx.fillStyle = '#93abc32a'
    ctx.fillRect(x, y - 0.5, r * 0.7, 0.6)
  }
  return tile
}
